//! FırsatPusula report registry.
//!
//! `Seal` stores the SHA-256 of a canonical report JSON in a program-derived account whose
//! address is derived from the report ID. The account can be created only once, so the first
//! seal for a report ID is permanent: nobody, including the original signer, can overwrite it.
//!
//! Instruction data (51 bytes):
//!   [0]      tag      = 0 (Seal)
//!   [1]      version  = report schema version
//!   [2]      bump     = PDA bump for seeds ["report", report_id]
//!   [3..19]  report_id (UUID bytes)
//!   [19..51] sha256
//!
//! Accounts:
//!   0. [signer, writable] authority, pays rent for the record
//!   1. [writable]         record PDA
//!   2. []                 system program
//!
//! Record layout (106 bytes): magic "FPSEAL01" | version u8 | bump u8 | report_id [16] |
//! sha256 [32] | authority [32] | slot u64 LE | unix_timestamp i64 LE

use solana_program::{
    account_info::{next_account_info, AccountInfo},
    clock::Clock,
    entrypoint::ProgramResult,
    msg,
    program::invoke_signed,
    program_error::ProgramError,
    pubkey::Pubkey,
    rent::Rent,
    system_instruction, system_program,
    sysvar::Sysvar,
};

pub const SEED: &[u8] = b"report";
pub const MAGIC: &[u8; 8] = b"FPSEAL01";
pub const RECORD_LEN: usize = 8 + 1 + 1 + 16 + 32 + 32 + 8 + 8;
pub const SEAL_DATA_LEN: usize = 1 + 1 + 1 + 16 + 32;

#[cfg(not(feature = "no-entrypoint"))]
solana_program::entrypoint!(process_instruction);

#[derive(Debug, PartialEq)]
pub struct Seal {
    pub version: u8,
    pub bump: u8,
    pub report_id: [u8; 16],
    pub sha256: [u8; 32],
}

pub fn parse_seal(data: &[u8]) -> Result<Seal, ProgramError> {
    if data.len() != SEAL_DATA_LEN || data[0] != 0 {
        return Err(ProgramError::InvalidInstructionData);
    }
    let mut report_id = [0u8; 16];
    report_id.copy_from_slice(&data[3..19]);
    let mut sha256 = [0u8; 32];
    sha256.copy_from_slice(&data[19..51]);
    Ok(Seal { version: data[1], bump: data[2], report_id, sha256 })
}

pub fn encode_record(seal: &Seal, authority: &Pubkey, slot: u64, unix_timestamp: i64) -> [u8; RECORD_LEN] {
    let mut record = [0u8; RECORD_LEN];
    record[0..8].copy_from_slice(MAGIC);
    record[8] = seal.version;
    record[9] = seal.bump;
    record[10..26].copy_from_slice(&seal.report_id);
    record[26..58].copy_from_slice(&seal.sha256);
    record[58..90].copy_from_slice(authority.as_ref());
    record[90..98].copy_from_slice(&slot.to_le_bytes());
    record[98..106].copy_from_slice(&unix_timestamp.to_le_bytes());
    record
}

pub fn process_instruction(program_id: &Pubkey, accounts: &[AccountInfo], data: &[u8]) -> ProgramResult {
    let seal = parse_seal(data)?;
    let iter = &mut accounts.iter();
    let authority = next_account_info(iter)?;
    let record = next_account_info(iter)?;
    let system = next_account_info(iter)?;

    if !authority.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if *system.key != system_program::ID {
        return Err(ProgramError::IncorrectProgramId);
    }
    let expected = Pubkey::create_program_address(&[SEED, &seal.report_id, &[seal.bump]], program_id)
        .map_err(|_| ProgramError::InvalidSeeds)?;
    if *record.key != expected {
        return Err(ProgramError::InvalidSeeds);
    }
    // A record that already exists is never rewritten: the first seal wins.
    if record.lamports() > 0 || !record.data_is_empty() {
        msg!("Report already sealed");
        return Err(ProgramError::AccountAlreadyInitialized);
    }

    let rent = Rent::get()?.minimum_balance(RECORD_LEN);
    invoke_signed(
        &system_instruction::create_account(authority.key, record.key, rent, RECORD_LEN as u64, program_id),
        &[authority.clone(), record.clone(), system.clone()],
        &[&[SEED, &seal.report_id, &[seal.bump]]],
    )?;

    let clock = Clock::get()?;
    record.try_borrow_mut_data()?.copy_from_slice(&encode_record(&seal, authority.key, clock.slot, clock.unix_timestamp));
    msg!("Report sealed: version {}", seal.version);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> Vec<u8> {
        let mut data = vec![0u8, 1, 254];
        data.extend_from_slice(&[7u8; 16]);
        data.extend_from_slice(&[9u8; 32]);
        data
    }

    #[test]
    fn parses_seal() {
        let seal = parse_seal(&sample()).unwrap();
        assert_eq!(seal, Seal { version: 1, bump: 254, report_id: [7; 16], sha256: [9; 32] });
    }

    #[test]
    fn rejects_wrong_length_or_tag() {
        assert!(parse_seal(&sample()[..50]).is_err());
        let mut data = sample();
        data[0] = 1;
        assert!(parse_seal(&data).is_err());
    }

    #[test]
    fn encodes_record_layout() {
        let seal = parse_seal(&sample()).unwrap();
        let authority = Pubkey::new_from_array([3; 32]);
        let record = encode_record(&seal, &authority, 42, -5);
        assert_eq!(&record[0..8], MAGIC);
        assert_eq!(record[8], 1);
        assert_eq!(&record[26..58], &[9u8; 32]);
        assert_eq!(&record[58..90], authority.as_ref());
        assert_eq!(u64::from_le_bytes(record[90..98].try_into().unwrap()), 42);
        assert_eq!(i64::from_le_bytes(record[98..106].try_into().unwrap()), -5);
    }
}
