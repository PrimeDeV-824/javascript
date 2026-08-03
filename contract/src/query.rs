use cosmwasm_std::{Deps, Order};
use cw_storage_plus::Bound;

use crate::{
    error::ContractError,
    msg::{TodoResponse, TodosResponse},
    state::{Todo, DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, TODOS, TODO_IDS_BY_POSITION},
};

pub fn query_todo(deps: Deps, owner: String, id: u64) -> Result<TodoResponse, ContractError> {
    let owner = deps.api.addr_validate(&owner)?;
    let todo = TODOS
        .may_load(deps.storage, (&owner, id))?
        .ok_or(ContractError::TodoNotFound { id })?;

    Ok(todo_response(todo))
}

pub fn query_todos(
    deps: Deps,
    owner: String,
    start_after_position: Option<u64>,
    limit: Option<u32>,
) -> Result<TodosResponse, ContractError> {
    let owner = deps.api.addr_validate(&owner)?;
    let limit = validated_limit(limit)?;
    let start = start_after_position.map(Bound::exclusive);
    let mut ordered_ids = TODO_IDS_BY_POSITION
        .prefix(&owner)
        .range(deps.storage, start, None, Order::Ascending)
        .take(limit as usize + 1)
        .collect::<Result<Vec<_>, _>>()?;
    let has_more = ordered_ids.len() > limit as usize;

    if has_more {
        ordered_ids.pop();
    }

    let todos = ordered_ids
        .into_iter()
        .map(|(position, id)| {
            let todo = TODOS
                .may_load(deps.storage, (&owner, id))?
                .ok_or(ContractError::TodoNotFound { id })?;

            if todo.position != position {
                return Err(ContractError::InvalidTodoOrder);
            }

            Ok(todo_response(todo))
        })
        .collect::<Result<Vec<_>, ContractError>>()?;
    let next_start_after_position = has_more
        .then(|| todos.last().map(|todo| todo.position))
        .flatten();

    Ok(TodosResponse {
        todos,
        next_start_after_position,
    })
}

fn validated_limit(limit: Option<u32>) -> Result<u32, ContractError> {
    let limit = limit.unwrap_or(DEFAULT_PAGE_LIMIT);

    if limit == 0 || limit > MAX_PAGE_LIMIT {
        return Err(ContractError::InvalidPagination);
    }

    Ok(limit)
}

fn todo_response(todo: Todo) -> TodoResponse {
    TodoResponse {
        id: todo.id,
        text: todo.text,
        completed: todo.completed,
        position: todo.position,
    }
}
