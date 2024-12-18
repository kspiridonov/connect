import { Canvas } from "fabric";
import type BoardHistory from "./history/BoardHistory";

export default class Keyboard {
    static init(canvas: Canvas, boardHistory: BoardHistory) {
        var processKeys = function (evt: any) {
            evt = evt || window.event;

            var movementDelta = 1;

            var activeObject = canvas.getActiveObject();
            var regKeyPressed = false;
            if (evt.keyCode === 37) {
                regKeyPressed = true;
                evt.preventDefault(); // Prevent the default action
                if (activeObject) {
                    let a = activeObject.get('left') - movementDelta;
                    activeObject.set('left', a);
                }

            } else if (evt.keyCode === 39) {
                regKeyPressed = true;
                evt.preventDefault(); // Prevent the default action
                if (activeObject) {
                    let a = activeObject.get('left') + movementDelta;
                    activeObject.set('left', a);
                }


            } else if (evt.keyCode === 38) {
                regKeyPressed = true;
                evt.preventDefault(); // Prevent the default action
                if (activeObject) {
                    var a = activeObject.get('top') - movementDelta;
                    activeObject.set('top', a);
                }
            } else if (evt.keyCode === 40) {
                regKeyPressed = true;
                evt.preventDefault(); // Prevent the default action
                if (activeObject) {
                    let a = activeObject.get('top') + movementDelta;
                    activeObject.set('top', a);
                }
            } else if ((evt.which == 89 || evt.keyCode == 89) && evt.ctrlKey) {
                boardHistory.redo();
            } else if ((evt.which == 90 || evt.keyCode == 90) && evt.ctrlKey) {
                // Ctrl + Z
                boardHistory.undo();
            }


            if (activeObject) {
                activeObject.setCoords();
                canvas.renderAll();
            }
            if (regKeyPressed) {
                regKeyPressed = false;
                canvas.fire<any>("object:moving", { target: activeObject, ignore: true });
                canvas.fire<any>("object:modified", { target: activeObject });
            }
        };
        document.addEventListener("keydown", processKeys, false);
    }
}