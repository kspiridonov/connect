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
        this.canvas.on<any, any>('board:objects:modified', this.processObjectModifiedBind);
        this.canvas.on<any, any>('board:objects:added', this.processObjectAddedBind);
        this.canvas.on<any, any>('board:objects:removed', this.processObjectRemovedBind);
    }
    public off() {
        this.canvas.off<any>('board:objects:modified', this.processObjectModifiedBind);
        this.canvas.off<any>('board:objects:added', this.processObjectAddedBind);
        this.canvas.off<any>('board:objects:removed', this.processObjectRemovedBind);
    }

    public undo() {
        this.canUndo() && this.doUndo();
    };
    public redo() {
        this.canRedo() && this.doRedo();
    };

    public canUndo(): boolean {
        return this.historyIndex >= 0;
    };
    public canRedo(): boolean {
        return this.historyIndex < this.history.length - 1;
    };

    private doUndo() {
        if (!this.canUndo()) {
            return;
        }
        this.canvas.discardActiveObject();
        let historyItem = this.history[this.historyIndex];
        let undo: any = null;
        let action = historyItem.action;
        if (!action) {
            console.warn("Can't undo: action not defined. Skip");
            return;
        }
        if (action.type == ActionType.Add) {
            undo = this.undoAdd.bind(this);
        } else if (action.type == ActionType.Remove) {
            undo = this.undoRemove.bind(this);
        } else if (action.type == ActionType.Modify) {
            undo = this.undoModify.bind(this);
        }

        undo(historyItem).then(() => {
            if (action) {
                this.fireEvent(historyItem, true);
            }
        });
        this.historyIndex--;
    }
    private doRedo() {
        if (!this.canRedo()) {
            return;
        }
        this.canvas.discardActiveObject();
        this.historyIndex++;
        let historyItem = this.history[this.historyIndex];
        let redo: any = null;
        let action = historyItem.action;
        if (!action) {
            console.warn("Can't redo: action not defined. Skip");
            return;
        }
        if (action.type == ActionType.Add) {
            redo = this.redoAdd.bind(this);
        } else if (action.type == ActionType.Remove) {
            redo = this.redoRemove.bind(this);
        } else if (action.type == ActionType.Modify) {
            redo = this.redoModify.bind(this);
        }

        redo(historyItem).then(() => {
            if (action) {
                this.fireEvent(historyItem, false);
            }
        });
    }
    private fireEvent(historyItem: HistoryItem, isUndo: boolean) {
        let action = historyItem.action;

        if (action?.type == ActionType.Add) {
            if (isUndo) {
                if (historyItem.objectsAfter) {
                    let objectsIdForDelete = Array<string>();
                    historyItem.objectsAfter.forEach((object) => {
                        objectsIdForDelete.push(object.id);
                    });
                    this.ws.sendMessage(JSON.stringify({ 'event': "deleteObjects", 'objects': objectsIdForDelete }));
                } else {
                    console.warn("Can't undo add: objectsAfter undefined. Skip");
                }
            } else {
                this.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': historyItem.objectsAfter }));
            }
        } else if (action?.type == ActionType.Remove) {
            if (isUndo) {
                this.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': historyItem.objectsBefore }));
            } else {
                if (historyItem.objectsBefore) {
                    let objectsIdForDelete = Array<string>();
                    historyItem.objectsBefore.forEach((object) => {
                        objectsIdForDelete.push(object.id);
                    });
                    this.ws.sendMessage(JSON.stringify({ 'event': "deleteObjects", 'objects': objectsIdForDelete }));
                } else {
                    console.warn("Can't undo remove: objectsBefore undefined. Skip");
                }
            }
        } else if (action?.type == ActionType.Modify) {
            if (isUndo) {
                this.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': historyItem.objectsBefore }));
            } else {
                this.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': historyItem.objectsAfter }));
            }
        }
    }
    private save(historyItem: HistoryItem) {
        if (this.historyIndex != -1 && this.historyIndex + 1 <= this.history.length) {
            this.history.length = this.historyIndex + 1;
        }
        if (this.historyIndex == this.MAX_HIST_ITEMS) {
            this.history.shift();
        } else {
            this.historyIndex++;
        }
        //console.debug(`save. Action: ${historyItem.action?.type} historyIndex: ${this.historyIndex}, objectsBefore: ${JSON.stringify(historyItem.objectsBefore)}, objectsAfter: ${JSON.stringify(historyItem.objectsAfter)}`);
        this.history[this.historyIndex] = historyItem;
    }


    private processObjectAdded(options: any) {
        if (options.isLocal) {
            this.save(new HistoryItem(options.objectsBefore, options.objectsAfter, new Action(ActionType.Add)));
        }
    }

    private processObjectRemoved(options: any) {
        if (options.isLocal) {
            this.save(new HistoryItem(options.objectsBefore, options.objectsAfter, new Action(ActionType.Remove)));
        }
    }

    private processObjectModified(options: any) {
        if (options.isLocal) {
            this.save(new HistoryItem(options.objectsBefore, options.objectsAfter, new Action(ActionType.Modify)));
        }
    }

    public inProccess() {
        return this.proccess;
    }

    private undoAdd(historyItem: HistoryItem) {
        let objectsAfter = historyItem.objectsAfter;
        if (!objectsAfter) {
            console.warn("Can't undo add: objectsAfter is undefined. Skip");
            return;
        }
        objectsAfter.forEach((object) => {
            let localObject = this.findObjectOnCanvasById(object.id);
            if (localObject) {
                this.canvas.remove(localObject);
            } else {
                console.warn("Can't undo add: object with id " + object.id + " not present on canvas");
            }
        });
        return Promise.resolve();
    }
    private redoAdd(historyItem: HistoryItem) {
        let objectsAfter = historyItem.objectsAfter;
        if (!objectsAfter) {
            console.warn("Can't redo add: objectsAfter is undefined. Skip");
            return;
        }
        return util.enlivenObjects(objectsAfter, {
            reviver: (object, instance) => {
                console.trace("redo add: object with id: " + (instance as any).id);
                this.canvas.add(instance as any);
            }
        });
    }

    private undoRemove(historyItem: HistoryItem) {
        let objectsBefore = historyItem.objectsBefore;
        if (!objectsBefore) {
            console.warn("Can't undo remove: objectsBefore is undefined. Skip");
            return;
        }
        return util.enlivenObjects(objectsBefore, {
            reviver: (object, instance) => {
                console.trace("undo remove: object with id: " + (instance as any).id);
                this.canvas.add(instance as any);
            }
        });
    }
    private redoRemove(historyItem: HistoryItem) {
        let objectsBefore = historyItem.objectsBefore;
        if (!objectsBefore) {
            console.warn("Can't redo remove: objectsAfter is undefined. Skip");
            return;
        }
        objectsBefore.forEach((object) => {
            let localObject = this.findObjectOnCanvasById(object.id);
            if (localObject) {
                this.canvas.remove(localObject);
            } else {
                console.warn("Can't redo remove: object with id " + object.id + " not present on canvas");
            }
        });
        return Promise.resolve();
    }

    private undoModify(historyItem: HistoryItem) {
        let objectsBefore = historyItem.objectsBefore;
        if (!objectsBefore) {
            console.warn("Can't undo modify: objectsBefore is undefined. Skip");
            return;
        }
        return util.enlivenObjects(objectsBefore, {
            reviver: (object, instance) => {
                console.trace("undo modify: object with id: " + (instance as any).id);
                let localObject = this.findObjectOnCanvasById((instance as any).id);
                if (localObject) {
                    console.trace("modify object id: " + localObject.id);
                    localObject.set({ left: (instance as any).left, top: (instance as any).top });
                    localObject.setCoords();
                    this.canvas.renderAll();
                }
            }
        });
    }

    private redoModify(historyItem: HistoryItem) {
        let objectsAfter = historyItem.objectsAfter;
        if (!objectsAfter) {
            console.warn("Can't redo modify: objectsAfter is undefined. Skip");
            return;
        }
        return util.enlivenObjects(objectsAfter, {
            reviver: (object, instance) => {
                console.trace("redo modify: object with id: " + (instance as any).id);
                let localObject = this.findObjectOnCanvasById((instance as any).id);
                if (localObject) {
                    console.trace("modify object id: " + localObject.id);
                    localObject.set({ left: (instance as any).left, top: (instance as any).top });
                    localObject.setCoords();
                    this.canvas.renderAll();
                }
            }
        });
    }

    private findObjectOnCanvasById(id: string): any {
        let localObjects = this.canvas.getObjects().filter((obj) => {
            //console.debug("OBJ.ID: " + obj.id);
            return obj.id == id;
        });
        return localObjects[0];
    }

}