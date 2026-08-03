use cosmwasm_schema::{cw_serde, QueryResponses};

#[cw_serde]
pub struct InstantiateMsg {}

#[cw_serde]
pub enum ExecuteMsg {
    CreateTodo { text: String },
    UpdateTodo { id: u64, text: String },
    ToggleTodo { id: u64 },
    DeleteTodo { id: u64 },
    ClearCompleted {},
    ReorderTodos { todo_ids: Vec<u64> },
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(TodoResponse)]
    Todo { owner: String, id: u64 },
    #[returns(TodosResponse)]
    Todos {
        owner: String,
        start_after_position: Option<u64>,
        limit: Option<u32>,
    },
}

#[cw_serde]
pub struct TodoResponse {
    pub id: u64,
    pub text: String,
    pub completed: bool,
    pub position: u64,
}

#[cw_serde]
pub struct TodosResponse {
    pub todos: Vec<TodoResponse>,
    pub next_start_after_position: Option<u64>,
}
