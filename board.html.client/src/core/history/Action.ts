export enum ActionType{
    Add,
    Remove,
    Modify
}
export default class Action {
    public type : ActionType;
    public object: any;
    constructor(type:ActionType,object:any){
        this.type = type;
        this.object = object;
    }
}