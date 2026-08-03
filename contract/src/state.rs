use cosmwasm_schema::cw_serde;
use cosmwasm_std::Addr;
use cw_storage_plus::Map;

pub const DEFAULT_PAGE_LIMIT: u32 = 20;
pub const MAX_PAGE_LIMIT: u32 = 100;

#[cw_serde]
pub struct Todo {
    pub id: u64,
    pub text: String,
    pub completed: bool,
    pub position: u64,
}

pub const NEXT_TODO_ID: Map<&Addr, u64> = Map::new("next_todo_id");
pub const TODOS: Map<(&Addr, u64), Todo> = Map::new("todos");
pub const TODO_IDS_BY_POSITION: Map<(&Addr, u64), u64> = Map::new("todo_ids_by_position");
