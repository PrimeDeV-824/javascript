use cosmwasm_std::{OverflowError, StdError};
use thiserror::Error;

#[derive(Error, Debug)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),

    #[error("arithmetic overflow")]
    Overflow(#[from] OverflowError),

    #[error("unauthorized")]
    Unauthorized,

    #[error("todo not found: {id}")]
    TodoNotFound { id: u64 },

    #[error("todo text cannot be empty")]
    EmptyTodoText,

    #[error("invalid pagination")]
    InvalidPagination,

    #[error("invalid todo order")]
    InvalidTodoOrder,

    #[error("duplicate todo position: {position}")]
    DuplicateTodoPosition { position: u64 },
}

impl PartialEq for ContractError {
    fn eq(&self, other: &Self) -> bool {
        match (self, other) {
            (Self::Std(left), Self::Std(right)) => left.to_string() == right.to_string(),
            (Self::Overflow(left), Self::Overflow(right)) => left.to_string() == right.to_string(),
            (Self::Unauthorized, Self::Unauthorized)
            | (Self::EmptyTodoText, Self::EmptyTodoText)
            | (Self::InvalidPagination, Self::InvalidPagination)
            | (Self::InvalidTodoOrder, Self::InvalidTodoOrder) => true,
            (Self::TodoNotFound { id: left }, Self::TodoNotFound { id: right })
            | (
                Self::DuplicateTodoPosition { position: left },
                Self::DuplicateTodoPosition { position: right },
            ) => left == right,
            _ => false,
        }
    }
}
