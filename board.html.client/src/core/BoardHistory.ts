import { Canvas } from "fabric";
import type WebSocketClient from "./websocket/WebSocketClient";
import type { FabricObject } from "node_modules/fabric/dist/fabric";

export default class BoardHistory {
    private MAX_HIST_ITEMS = 50;
    private canvas: Canvas;
    private state: any;
    // past states
    private _undo = <any>[];
    // reverted states
    private _redo = <any>[];
    private processObjectAddedBind: any;
    private processObjectModifiedBind: any;
    private proccess: boolean = false;
    private ws: WebSocketClient;
    constructor(canvas: Canvas, ws: WebSocketClient) {
        this.processObjectAddedBind = this.processObjectAdded.bind(this);
        this.processObjectModifiedBind = this.save.bind(this);
        this.canvas = canvas;
        this.ws = ws;
    }
    public on() {
        this.save();
        this.canvas.on('object:modified', this.processObjectModifiedBind);
        this.canvas.on('object:added', this.processObjectAddedBind);
        this.canvas.on('object:removed', this.processObjectAddedBind);
    }
    public off() {
        this.canvas.off('object:modified', this.processObjectModifiedBind);
        this.canvas.off('object:added', this.processObjectAddedBind);
        this.canvas.off('object:removed', this.processObjectAddedBind);
    }

    public undo() {
        this.canUndo() && this.replay(this._undo, this._redo);
        this.canvas.fire<any>("board:undo", {});
    };
    public redo() {
        this.canRedo() && this.replay(this._redo, this._undo);
        this.canvas.fire<any>("board:redo", {});
    };

    public canUndo(): boolean {
        return this._undo.length > 0;
    };
    public canRedo(): boolean {
        return this._redo.length > 0;
    };
    /**
     * Push the current state into the undo stack and then capture the current state
     */
    private save() {
        // clear the redo stack
        this._redo = [];
        // initial call won't have a state
        if (this.state) {
            if (this._undo.length == this.MAX_HIST_ITEMS) {
                this._undo.shift();
            }
            this._undo.push(this.state);
        }
        this.state = JSON.stringify(this.canvas.toDatalessJSON(['originX', 'originY', 'selectable', 'evented', 'visible', 'strokeWidth', 'hasRotatingPoint', 'id', 'label']));
    }

    private replay(playStack: any[], saveStack: any[]) {
        let _self = this;
        this.proccess = true;
        saveStack.push(this.state);
        let previousObjects = _self.canvas.getObjects();
        this.state = playStack.pop();
        this.canvas.off('object:removed', this.processObjectAddedBind);
        this.canvas.clear();
        this.canvas.off('object:added', this.processObjectAddedBind);
        this.canvas.loadFromJSON(this.state).then(() => {
            _self.canvas.renderAll();
            _self.canvas.on('object:added', _self.processObjectAddedBind);
            _self.canvas.on('object:removed', _self.processObjectAddedBind);
            let objects = _self.canvas.getObjects();
            let _objectToSave = [];
            let _objectsById: Map<string, FabricObject> = new Map<string, FabricObject>();
            for (let i = 0; i < objects.length; i++) {
                objects[i].selectable = false;
                objects[i].evented = false;
                let id = objects[i].id;
                if (id) {
                    _objectToSave.push(objects[i].toJSON());
                    _objectsById.set(id, objects[i])
                } else {
                    console.warn("Object hasn't id: " + objects[i].toJSON());
                }
            }
            let _objectIdsForDelete = new Array<string>();
            for (let i = 0; i < previousObjects.length; i++) {
                let id = previousObjects[i].id;
                if (id) {
                    if (!_objectsById.has(id)) {
                        _objectIdsForDelete.push(id);
                    }
                } else {
                    console.warn("Object hasn't id: " + previousObjects[i].toJSON());
                }
            }
            _self.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': _objectToSave }));
            if (_objectIdsForDelete.length >= 1) {
                _self.ws.sendMessage(JSON.stringify({ 'event': "deleteObjects", 'objects': _objectIdsForDelete }));
            }
            this.proccess = false;
        });
    }

    processObjectAdded(options: any) {
        if (options.target && options.target.isTmp) {
            return;
        }
        this.save();
    }

    public inProccess() {
        return this.proccess;
    }

}