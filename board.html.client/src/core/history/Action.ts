export enum ActionType {
    Add,
    Remove,
    Modify
}
export default class Action {
    public type: ActionType;
    constructor(type: ActionType) {
        this.type = type;
    }
}