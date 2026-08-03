use cosmwasm_std::{
    entry_point, to_json_binary, Binary, Deps, DepsMut, Env, MessageInfo, Response,
};
use cw2::set_contract_version;

use crate::{
    error::ContractError,
    execute::{clear_completed, create_todo, delete_todo, reorder_todos, toggle_todo, update_todo},
    msg::{ExecuteMsg, InstantiateMsg, QueryMsg},
    query::{query_todo, query_todos},
};

pub const CONTRACT_NAME: &str = "crates.io:onchain-todo-list";
pub const CONTRACT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    _msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    set_contract_version(deps.storage, CONTRACT_NAME, CONTRACT_VERSION)?;

    Ok(Response::new()
        .add_attribute("action", "instantiate")
        .add_attribute("owner", info.sender))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::CreateTodo { text } => create_todo(deps, info, text),
        ExecuteMsg::UpdateTodo { id, text } => update_todo(deps, info, id, text),
        ExecuteMsg::ToggleTodo { id } => toggle_todo(deps, info, id),
        ExecuteMsg::DeleteTodo { id } => delete_todo(deps, info, id),
        ExecuteMsg::ClearCompleted {} => clear_completed(deps, info),
        ExecuteMsg::ReorderTodos { todo_ids } => reorder_todos(deps, info, todo_ids),
    }
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> Result<Binary, ContractError> {
    match msg {
        QueryMsg::Todo { owner, id } => Ok(to_json_binary(&query_todo(deps, owner, id)?)?),
        QueryMsg::Todos {
            owner,
            start_after_position,
            limit,
        } => Ok(to_json_binary(&query_todos(
            deps,
            owner,
            start_after_position,
            limit,
        )?)?),
    }
}
