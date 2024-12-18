import type Action from "./Action";

export default class HistoryItem {
    public objects : Array<any> = new Array<any>();
    public action?: Action;
    constructor(objects : Array<any>,action?: Action){
        this.objects = objects;
        this.action = action;
    }
}