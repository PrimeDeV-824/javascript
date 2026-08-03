use std::collections::BTreeSet;

use cosmwasm_std::{Addr, DepsMut, MessageInfo, Order, OverflowError, OverflowOperation, Response};

use crate::{
    error::ContractError,
    state::{Todo, NEXT_TODO_ID, TODOS, TODO_IDS_BY_POSITION},
};

const MAX_TODO_TEXT_BYTES: usize = 280;

pub fn create_todo(
    deps: DepsMut,
    info: MessageInfo,
    text: String,
) -> Result<Response, ContractError> {
    let text = validated_text(text)?;
    let id = NEXT_TODO_ID
        .may_load(deps.storage, &info.sender)?
        .unwrap_or(1);
    let next_id = id
        .checked_add(1)
        .ok_or_else(|| ContractError::Overflow(OverflowError::new(OverflowOperation::Add)))?;
    let position = next_position(deps.storage, &info.sender)?;

    if TODO_IDS_BY_POSITION
        .may_load(deps.storage, (&info.sender, position))?
        .is_some()
    {
        return Err(ContractError::DuplicateTodoPosition { position });
    }

    let todo = Todo {
        id,
        text,
        completed: false,
        position,
    };

    TODOS.save(deps.storage, (&info.sender, id), &todo)?;
    TODO_IDS_BY_POSITION.save(deps.storage, (&info.sender, position), &id)?;
    NEXT_TODO_ID.save(deps.storage, &info.sender, &next_id)?;

    Ok(Response::new()
        .add_attribute("action", "create_todo")
        .add_attribute("owner", info.sender)
        .add_attribute("todo_id", id.to_string()))
}

pub fn update_todo(
    deps: DepsMut,
    info: MessageInfo,
    id: u64,
    text: String,
) -> Result<Response, ContractError> {
    let text = validated_text(text)?;
    let mut todo = load_todo(deps.storage, &info.sender, id)?;
    todo.text = text;
    TODOS.save(deps.storage, (&info.sender, id), &todo)?;

    Ok(Response::new()
        .add_attribute("action", "update_todo")
        .add_attribute("owner", info.sender)
        .add_attribute("todo_id", id.to_string()))
}

pub fn toggle_todo(deps: DepsMut, info: MessageInfo, id: u64) -> Result<Response, ContractError> {
    let mut todo = load_todo(deps.storage, &info.sender, id)?;
    todo.completed = !todo.completed;
    let completed = todo.completed;
    TODOS.save(deps.storage, (&info.sender, id), &todo)?;

    Ok(Response::new()
        .add_attribute("action", "toggle_todo")
        .add_attribute("owner", info.sender)
        .add_attribute("todo_id", id.to_string())
        .add_attribute("completed", completed.to_string()))
}

pub fn delete_todo(deps: DepsMut, info: MessageInfo, id: u64) -> Result<Response, ContractError> {
    let todo = load_todo(deps.storage, &info.sender, id)?;
    TODOS.remove(deps.storage, (&info.sender, id));
    TODO_IDS_BY_POSITION.remove(deps.storage, (&info.sender, todo.position));
    compact_positions(deps.storage, &info.sender)?;

    Ok(Response::new()
        .add_attribute("action", "delete_todo")
        .add_attribute("owner", info.sender)
        .add_attribute("todo_id", id.to_string()))
}

pub fn clear_completed(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {
    let ordered_ids = TODO_IDS_BY_POSITION
        .prefix(&info.sender)
        .range(deps.storage, None, None, Order::Ascending)
        .collect::<Result<Vec<_>, _>>()?;

    let completed_todos = ordered_ids
        .into_iter()
        .map(|(position, id)| {
            let todo = load_todo(deps.storage, &info.sender, id)?;
            Ok((position, todo.completed, id))
        })
        .collect::<Result<Vec<_>, ContractError>>()?;

    let mut removed_count = 0_u64;
    for (position, completed, id) in completed_todos {
        if completed {
            TODOS.remove(deps.storage, (&info.sender, id));
            TODO_IDS_BY_POSITION.remove(deps.storage, (&info.sender, position));
            removed_count += 1;
        }
    }

    if removed_count > 0 {
        compact_positions(deps.storage, &info.sender)?;
    }

    Ok(Response::new()
        .add_attribute("action", "clear_completed")
        .add_attribute("owner", info.sender)
        .add_attribute("removed_count", removed_count.to_string()))
}

pub fn reorder_todos(
    deps: DepsMut,
    info: MessageInfo,
    todo_ids: Vec<u64>,
) -> Result<Response, ContractError> {
    let existing_ids = TODO_IDS_BY_POSITION
        .prefix(&info.sender)
        .range(deps.storage, None, None, Order::Ascending)
        .collect::<Result<Vec<_>, _>>()?;

    if todo_ids.len() != existing_ids.len() {
        return Err(ContractError::InvalidTodoOrder);
    }

    let mut seen_ids = BTreeSet::new();
    let mut changes = Vec::new();

    for (index, id) in todo_ids.into_iter().enumerate() {
        if !seen_ids.insert(id) {
            return Err(ContractError::InvalidTodoOrder);
        }

        let todo = load_todo(deps.storage, &info.sender, id)
            .map_err(|_| ContractError::InvalidTodoOrder)?;
        let position = index as u64;

        if todo.position != position {
            changes.push((id, todo, position));
        }
    }

    for (id, todo, _) in &changes {
        let indexed_id = TODO_IDS_BY_POSITION
            .may_load(deps.storage, (&info.sender, todo.position))?
            .ok_or(ContractError::InvalidTodoOrder)?;

        if indexed_id != *id {
            return Err(ContractError::InvalidTodoOrder);
        }

        TODO_IDS_BY_POSITION.remove(deps.storage, (&info.sender, todo.position));
    }

    for (id, mut todo, position) in changes {
        todo.position = position;
        TODOS.save(deps.storage, (&info.sender, id), &todo)?;
        TODO_IDS_BY_POSITION.save(deps.storage, (&info.sender, position), &id)?;
    }

    Ok(Response::new()
        .add_attribute("action", "reorder_todos")
        .add_attribute("owner", info.sender)
        .add_attribute("todo_count", seen_ids.len().to_string()))
}

fn validated_text(text: String) -> Result<String, ContractError> {
    let text = text.trim().to_owned();

    if text.is_empty() {
        return Err(ContractError::EmptyTodoText);
    }

    if text.len() > MAX_TODO_TEXT_BYTES {
        return Err(ContractError::Std(cosmwasm_std::StdError::msg(
            "todo text exceeds 280 bytes",
        )));
    }

    Ok(text)
}

fn compact_positions(
    storage: &mut dyn cosmwasm_std::Storage,
    owner: &Addr,
) -> Result<(), ContractError> {
    let ordered_ids = TODO_IDS_BY_POSITION
        .prefix(owner)
        .range(storage, None, None, Order::Ascending)
        .collect::<Result<Vec<_>, _>>()?;
    let mut changes = Vec::new();

    for (index, (current_position, id)) in ordered_ids.into_iter().enumerate() {
        let todo = load_todo(storage, owner, id)?;

        if todo.position != current_position {
            return Err(ContractError::InvalidTodoOrder);
        }

        let position = index as u64;
        if current_position != position {
            changes.push((id, todo, position));
        }
    }

    for (id, todo, _) in &changes {
        let indexed_id = TODO_IDS_BY_POSITION
            .may_load(storage, (owner, todo.position))?
            .ok_or(ContractError::InvalidTodoOrder)?;

        if indexed_id != *id {
            return Err(ContractError::InvalidTodoOrder);
        }

        TODO_IDS_BY_POSITION.remove(storage, (owner, todo.position));
    }

    for (id, mut todo, position) in changes {
        todo.position = position;
        TODOS.save(storage, (owner, id), &todo)?;
        TODO_IDS_BY_POSITION.save(storage, (owner, position), &id)?;
    }

    Ok(())
}

fn next_position(storage: &dyn cosmwasm_std::Storage, owner: &Addr) -> Result<u64, ContractError> {
    match TODO_IDS_BY_POSITION
        .prefix(owner)
        .range(storage, None, None, Order::Descending)
        .next()
        .transpose()?
    {
        Some((position, _)) => position
            .checked_add(1)
            .ok_or_else(|| ContractError::Overflow(OverflowError::new(OverflowOperation::Add))),
        None => Ok(0),
    }
}

fn load_todo(
    storage: &dyn cosmwasm_std::Storage,
    owner: &Addr,
    id: u64,
) -> Result<Todo, ContractError> {
    TODOS
        .may_load(storage, (owner, id))?
        .ok_or(ContractError::TodoNotFound { id })
}
