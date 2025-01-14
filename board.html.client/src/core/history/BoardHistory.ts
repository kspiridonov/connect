import { Canvas, util } from "fabric";
import type WebSocketClient from "../websocket/WebSocketClient";
import type { FabricObject } from "node_modules/fabric/dist/fabric";
import HistoryItem from "./HistoryItem";
import Action, { ActionType } from "./Action";
import Grid from "../Grid";
import Settings from "@/settings/Settings";

export default class BoardHistory {
    private MAX_HIST_ITEMS = 50;
    private canvas: Canvas;
    private state: HistoryItem = new HistoryItem([]);
    // past states
    private history: Array<HistoryItem> = new Array<HistoryItem>();
    private historyIndex = -1;
    private processObjectAddedBind: any;
    private processObjectRemovedBind: any;
    private processObjectModifiedBind: any;
    private proccess: boolean = false;
    private ws: WebSocketClient;
    constructor(canvas: Canvas, ws: WebSocketClient) {
        this.processObjectAddedBind = this.processObjectAdded.bind(this);
        this.processObjectRemovedBind = this.processObjectRemoved.bind(this);
        this.processObjectModifiedBind = this.processObjectModified.bind(this);
        this.canvas = canvas;
        this.ws = ws;
    }
    public on() {
        this.save();
        this.canvas.on<any, any>('board:object:modified', this.processObjectModifiedBind);
        this.canvas.on<any, any>('board:object:added', this.processObjectAddedBind);
        this.canvas.on<any, any>('board:object:removed', this.processObjectRemovedBind);
    }
    public off() {
        this.canvas.off<any>('board:object:modified', this.processObjectModifiedBind);
        this.canvas.off<any>('board:object:added', this.processObjectAddedBind);
        this.canvas.off<any>('board:object:removed', this.processObjectRemovedBind);
    }

    public undo() {
        this.canUndo() && this.doUndo();
    };
    public redo() {
        this.canRedo() && this.doRedo();
    };

    public canUndo(): boolean {
        return this.historyIndex >= 1;
    };
    public canRedo(): boolean {
        return this.historyIndex < this.history.length - 1;
    };

    private doUndo() {
        let objectsAddedByOtherCreator = this.getObjectsAddedByOtherCreator();
        let action = this.history[this.historyIndex].action;
        if (!this.canUndo()) {
            return;
        }
        this.historyIndex--;
        let savedObjects = this.history[this.historyIndex].objects;
        this.canvas.clear();
        Grid.createGrid(Settings.getBoardWidth(), Settings.getBoardHeight(), this.canvas);
        util.enlivenObjects(objectsAddedByOtherCreator, {
            reviver: (object, instance) => {
                console.trace("restore object id: " + (instance as any).id);
                this.canvas.add(instance as any);
            }
        }).then(() => {
            return util.enlivenObjects(savedObjects, {
                reviver: (object, instance) => {
                    console.trace("restore object id: " + (instance as any).id);
                    this.canvas.add(instance as any);
                }
            });
        }).then(() => {
             let needToAddObjects: any[] = [];
             if (action && action.type == ActionType.Modify) {
                 let beforeObjects = action.object.before as any[];
                 beforeObjects.forEach((beforeObject) => {
                     let localObjects = this.canvas.getObjects().filter((obj) => { return obj.id == beforeObject.id; });
                     if (localObjects.length == 0) {
                         needToAddObjects.push(beforeObject);
                     }
                 });
             }
             return util.enlivenObjects(needToAddObjects, {
                 reviver: (object, instance) => {
                     console.trace("restore object id: " + (instance as any).id);
                     this.canvas.add(instance as any);
                 }
             });
        }).then(() => {
            if (action) {
                this.fireEvent(action, true);
            }
        });
    }
    private doRedo() {
        let objectsAddedByOtherCreator = this.getObjectsAddedByOtherCreator();
        if (!this.canRedo()) {
            return;
        }
        this.historyIndex++;
        let action = this.history[this.historyIndex].action;
        let savedObjects = this.history[this.historyIndex].objects;
        this.canvas.clear();
        Grid.createGrid(Settings.getBoardWidth(), Settings.getBoardHeight(), this.canvas);
        util.enlivenObjects(objectsAddedByOtherCreator, {
            reviver: (object, instance) => {
                console.trace("restore object id: " + (instance as any).id);
                this.canvas.add(instance as any);
            }
        }).then(() => {
            return util.enlivenObjects(savedObjects, {
                reviver: (object, instance) => {
                    console.trace("restore object id: " + (instance as any).id);
                    this.canvas.add(instance as any);
                }
            });
        }).then(() => {
            if (action) {
                this.fireEvent(action, false);
            }
        });
    }
    private fireEvent(action: Action, isUndo: boolean) {
        if (action.type == ActionType.Add) {
            if (isUndo) {
                this.ws.sendMessage(JSON.stringify({ 'event': "deleteObjects", 'objects': [action.object.id] }));
            } else {
                this.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': [action.object] }));
            }
        } else if (action.type == ActionType.Remove) {
            if (isUndo) {
                this.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': [action.object] }));
            } else {
                this.ws.sendMessage(JSON.stringify({ 'event': "deleteObjects", 'objects': [action.object.id] }));
            }
        } else if (action.type == ActionType.Modify) {
            if (isUndo) {
                this.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': action.object.before }));
            } else {
                this.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': action.object.after }));
            }
        }
    }
    private save(action?: Action) {
        let objectForSavingInHistory = this.getObjectsForSavingInHistory(action);
        if (this.historyIndex + 1 <= this.history.length) {
            this.history.length = this.historyIndex + 1;
        }
        if (this.historyIndex == this.MAX_HIST_ITEMS) {
            this.history.shift();
        } else {
            this.historyIndex++;
        }
        console.debug(`save. objectForSavingInHistory.length: ${objectForSavingInHistory.length}, historyIndex: ${this.historyIndex}`);
        this.history[this.historyIndex] = new HistoryItem(objectForSavingInHistory, action);
    }

    private getObjectsForSavingInHistory(action?: Action): Array<any> {
        let objects = this.canvas.getObjects();
        let objectsForSaving: Array<any> = new Array<any>();
        for (let i = 0; i < objects.length; i++) {
            if (objects[i].id != Grid.id && (!objects[i].addedByOtherCreator
                || (action && action.type == ActionType.Modify && action.object.after && action.object.after.filter((object: any) => { object.id == objects[i].id; }).length > 0)
                || (action && action.object.id == objects[i].id))) {
                if (action && action.type == ActionType.Modify) {
                    let point = objects[i].calcOCoords();
                    let myobj = objects[i].toObject();
                    myobj.left = point.tl.x;
                    myobj.top = point.tl.y;
                    objectsForSaving.push(myobj);
                } else {
                    objectsForSaving.push(objects[i].toObject());
                }
            }
        }
        return objectsForSaving;
    }

    private getObjectsAddedByOtherCreator(): Array<any> {
        let objects = this.canvas.getObjects();
        let objectsAddedByOtherCreator: Array<any> = new Array<any>();
        for (let i = 0; i < objects.length; i++) {
            if (objects[i].addedByOtherCreator) {
                objectsAddedByOtherCreator.push(objects[i].toObject());
            }
        }
        return objectsAddedByOtherCreator;
    }


    private processObjectAdded(options: any) {
        if (options.isLocal || !(options.target as FabricObject).addedByOtherCreator) {
            this.save(new Action(ActionType.Add, options.target.toObject()));
        }
    }

    private processObjectRemoved(options: any) {
        if (options.isLocal || !(options.target as FabricObject).addedByOtherCreator) {
            this.save(new Action(ActionType.Remove, options.target));
        }
    }

    private processObjectModified(options: any) {
        if (options.isLocal) {
            this.save(new Action(ActionType.Modify, options.target));
        }
    }

    public inProccess() {
        return this.proccess;
    }

}