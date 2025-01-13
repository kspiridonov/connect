import { FabricObject, Point, util } from 'fabric';

declare module "fabric" {
  // to have the properties recognized on the instance and in the constructor
  interface FabricObject {
    id?: string;
    addedByOtherCreator?: boolean;
    getAbsolute: () => Point
  }
  // to have the properties typed in the exported object
  interface SerializedObjectProps {
    id?: string;
    addedByOtherCreator?: boolean;
  }
}

// to actually have the properties added to the serialized object
FabricObject.customProperties = ['id', 'addedByOtherCreator'];

FabricObject.prototype.getAbsolute = function () {
  if (this.group) {
    let matrix = this.calcTransformMatrix();
    return util.transformPoint({ x: this.top, y: this.left }, matrix)
  } else {
    return new Point(this.top, this.left)
  }
};