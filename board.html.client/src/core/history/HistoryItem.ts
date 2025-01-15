import type Action from "./Action";

export default class HistoryItem {
    public objectsBefore?: Array<any>;
    public objectsAfter?: Array<any>;
    public action?: Action;
    constructor(objectsBefore?: Array<any>, objectsAfter?: Array<any>, action?: Action) {
        this.objectsBefore = objectsBefore;
        this.objectsAfter = objectsAfter;
        this.action = action;
    }
}