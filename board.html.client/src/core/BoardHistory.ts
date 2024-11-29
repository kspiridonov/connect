import { Canvas } from "fabric";

export default class BoardHistory {
    private MAX_HIST_ITEMS = 50;
    private canvas: Canvas;
    private state: any;
    // past states
    private _undo = <any>[];
    // reverted states
    private _redo = <any>[];
    private processObjectAddedBind: any
    constructor(canvas: Canvas) {
        let _self = this;
        this.processObjectAddedBind = this.processObjectAdded.bind(this);
        this.canvas = canvas;
        this.save();
        canvas.on('object:modified', function (options:any) {
            _self.save();
        });

        canvas.on('object:added', this.processObjectAddedBind);
        canvas.on('object:removed', this.processObjectAddedBind);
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
        saveStack.push(this.state);
        this.state = playStack.pop();
        this.canvas.off('object:removed', this.processObjectAddedBind);
        // TODO turn both buttons off for the moment to prevent rapid clicking
        this.canvas.clear();
        this.canvas.off('object:added', _self.processObjectAddedBind);
        this.canvas.loadFromJSON(this.state).then(() => {
            _self.canvas.renderAll();
            _self.canvas.on('object:added', _self.processObjectAddedBind);
            _self.canvas.on('object:removed', _self.processObjectAddedBind);
            let objects = _self.canvas.getObjects();
            for (let i = 0; i < objects.length; i++) {
                objects[i].selectable = false;
                objects[i].evented = false;
            }
        });
    }

    processObjectAdded(options: any) {
        if (options.target && options.target.isTmp) {
            return;
        }
        this.save();
    }

}