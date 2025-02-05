package board_routes_manager

import (
	"encoding/json"
	"fmt"
	"ksp/connect/core"
	"ksp/connect/http_server/ws_util"
	l "ksp/connect/logger"
	"net/http"
	"sync"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	c "github.com/ostafen/clover/v2"
	"github.com/ostafen/clover/v2/document"
	"github.com/ostafen/clover/v2/query"
	"github.com/pkg/errors"
)

const BOARD_COLLECTION_NAME = "boards"

type BoardRoutesManager struct {
	db            *c.DB
	boardInfoById *core.SyncMap[BoardIdInfo]
}

type BoardIdInfo struct {
	Id      string
	WsByIds *core.SyncMap[ws_util.ThreadSafeWsWriter]
}

type BoardWebsocketMessage struct {
	Event   string `json:"event"`
	Objects []any  `json:"objects,omitempty"`
	Desc    string `json:"desc,omitempty"`
}

var mu sync.Mutex

func NewBoardRoutesManager() (*BoardRoutesManager, error) {
	db, err := c.Open("clover-db")
	if err != nil {
		l.Log.Errorf("Error to init clover db: %s", err, err.Error())
		return nil, err
	}
	hasBoards, err := db.HasCollection("boards")
	if err != nil {
		return nil, nil
	}
	if !hasBoards {
		db.CreateCollection(BOARD_COLLECTION_NAME) // create a new collection named "boards"
	}
	return &BoardRoutesManager{db: db, boardInfoById: core.NewSyncMap[BoardIdInfo]()}, nil
}
func (b *BoardRoutesManager) SetRoutes(router *gin.Engine) {
	router.GET("/ws/board/:id", func(c *gin.Context) {
		b.websocketHandler(c, c.Param("id"))
	})
}

func (b *BoardRoutesManager) Close() {
	b.db.Close()
}

var upgrader = websocket.Upgrader{
	//check origin will check the cross region source (note : please not using in production)
	CheckOrigin: func(r *http.Request) bool {
		//Here we just allow the chrome extension client accessable (you should check this verify accourding your client source)
		return true
	},
}

func (b *BoardRoutesManager) websocketHandler(gCtx *gin.Context, boardId string) {
	// Upgrade HTTP request to Websocket
	c, err := upgrader.Upgrade(gCtx.Writer, gCtx.Request, nil)
	if err != nil {
		l.Log.Error("upgrade:", err)
		return
	}
	ws := &ws_util.ThreadSafeWsWriter{Id: uuid.NewString(), BoardId: boardId, Conn: c, Mutex: sync.Mutex{}}
	defer c.Close()
	boardInfo, err := b.boardInfoById.Load(boardId)
	if err != nil {
		boardInfo = &BoardIdInfo{Id: boardId, WsByIds: core.NewSyncMap[ws_util.ThreadSafeWsWriter]()}
		b.boardInfoById.Store(boardId, boardInfo)
	}
	boardInfo.WsByIds.Store(ws.Id, ws)
	defer (func() {
		b.sendToOthersClients(ws, &BoardWebsocketMessage{Event: "clientExit", Objects: []any{ws.Id}})
		boardInfo.WsByIds.Delete(ws.Id)
	})()

	message := &BoardWebsocketMessage{}
	for {
		_, raw, err := c.ReadMessage()
		if err != nil {
			l.Log.Error("Error read ws message", err)
			return
		} else if err := json.Unmarshal(raw, &message); err != nil {
			l.Log.Errorf("Error parse ws message: %s", err, string(raw))
			continue
		}
		if boardId == "" {
			l.Log.Warningf("Wrong message format: %v. Skip.", message)
			return
		}
		switch message.Event {
		case "saveObjects":
			{
				exists, err := b.isBoardExists(boardId)
				if err != nil {
					errMsg := fmt.Sprintf("Error to get board with id:%s, error: %s", boardId, err.Error())
					l.Log.Error(errMsg, err)
					ws.WriteJSON(BoardWebsocketMessage{Event: "saveObjectsError"})
					break
				}
				var validObjects []any
				if exists {
					validObjects, err = b.saveObjectsInBoard(boardId, message)
				} else {
					validObjects, err = b.addNewBoard(boardId, message)
				}
				if err != nil {
					errMsg := fmt.Sprintf("Error to save board with id: %s., error: %s", boardId, err.Error())
					l.Log.Error(errMsg, err)
					ws.WriteJSON(BoardWebsocketMessage{Event: "saveObjectsError", Desc: errMsg})
				} else {
					ws.WriteJSON(BoardWebsocketMessage{Event: "saveObjectsOK", Desc: "OK"})
					if len(validObjects) != 0 {
						message.Objects = validObjects
						b.sendToOthersClients(ws, message)
					}
				}
			}
		case "deleteObjects":
			{
				exists, err := b.isBoardExists(boardId)
				if err != nil {
					errMsg := fmt.Sprintf("Error to get board with id:%s, error: %s", boardId, err.Error())
					l.Log.Error(errMsg, err)
					ws.WriteJSON(BoardWebsocketMessage{Event: "deleteObjectsError"})
					break
				}
				var validIds []any
				if exists {
					validIds, err = b.deleteObjectsFromBoard(boardId, message)
					if err != nil {
						errMsg := fmt.Sprintf("Error to delete objects from board with id: %s., error: %s", boardId, err.Error())
						l.Log.Error(errMsg, err)
						ws.WriteJSON(BoardWebsocketMessage{Event: "deleteObjectsError", Desc: errMsg})
					} else {
						ws.WriteJSON(BoardWebsocketMessage{Event: "deleteObjectsOK", Desc: "OK"})
						if len(validIds) != 0 {
							message.Objects = validIds
							b.sendToOthersClients(ws, message)
						}
					}
				} else {
					errMsg := fmt.Sprintf("Board with id: %s do not exists", boardId)
					l.Log.Error(errMsg, err)
					ws.WriteJSON(BoardWebsocketMessage{Event: "deleteObjectsError", Desc: errMsg})
				}
			}
		case "getObjects":
			{
				boardDoc, err := b.getBoardById(boardId)
				if err != nil {
					errMsg := fmt.Sprintf("Error to get board with id: %s, error: %s", boardId, err.Error())
					l.Log.Error(errMsg, err)
					ws.WriteJSON(BoardWebsocketMessage{Event: "getObjectsError", Desc: errMsg})
					break
				}
				if boardDoc == nil {
					ws.WriteJSON(BoardWebsocketMessage{Event: "getObjectsOK"})
					break
				}
				boardDocJson := &struct {
					Id             string `clover:"id"`
					ObjectsByIdStr string `clover:"objectsById"`
				}{}
				err = boardDoc.Unmarshal(boardDocJson)
				if err != nil {
					errMsg := fmt.Sprintf("Error parse board with id: %s from clover db., error: %s", boardId, err.Error())
					l.Log.Error(errMsg, err)
					ws.WriteJSON(BoardWebsocketMessage{Event: "getObjectError", Desc: errMsg})
					break
				}
				objectsById := map[string]map[string]any{}
				err = json.Unmarshal([]byte(boardDocJson.ObjectsByIdStr), &objectsById)
				if err != nil {
					errMsg := fmt.Sprintf("Error parse board.ObjectsById with id: %s from clover db., error: %s", boardId, err.Error())
					l.Log.Error(errMsg, err)
					ws.WriteJSON(BoardWebsocketMessage{Event: "getObjectError", Desc: errMsg})
					break
				}
				objects := make([]any, 0)
				for _, v := range objectsById {
					l.Log.Tracef("getObjectsOK. Board id: %s, object id: %s", boardId, v["id"])
					objects = append(objects, v)
				}
				ws.WriteJSON(BoardWebsocketMessage{Event: "getObjectsOK", Objects: objects})
			}
		case "mouseMove":
			{
				object := message.Objects[0]
				if objectMap, ok := object.(map[string]any); ok {
					objectMap["id"] = ws.Id
					b.sendToOthersClients(ws, message)
				} else {
					l.Log.Warningf("Mouse move: wrong format: %v for ws id: %s, board: %s", object, ws.Id, ws.BoardId)
				}
			}
		}
	}
}

func (b *BoardRoutesManager) isBoardExists(id string) (bool, error) {
	foundDocuments, err := b.db.FindAll(query.NewQuery(BOARD_COLLECTION_NAME).Where(query.Field("id").Eq(id)))
	return len(foundDocuments) != 0, err
}

func (b *BoardRoutesManager) getBoardById(id string) (*document.Document, error) {
	foundDocument, err := b.db.FindFirst(query.NewQuery(BOARD_COLLECTION_NAME).Where(query.Field("id").Eq(id)))
	return foundDocument, err
}

func (b *BoardRoutesManager) addNewBoard(id string, message *BoardWebsocketMessage) ([]any, error) {
	if len(message.Objects) == 0 {
		return nil, errors.New(fmt.Sprintf("Wrong message format. Can't add new board without objects. BoardId: %s", id))
	}
	mu.Lock()
	defer mu.Unlock()
	doc := document.NewDocument()
	objectsById := map[string]interface{}{}
	validObjects := make([]any, 0)
	for _, v := range message.Objects {
		if vMap, ok := v.(map[string]any); ok {
			if id, ok := vMap["id"].(string); ok {
				validObjects = append(validObjects, v)
				objectsById[id] = v
			} else {
				l.Log.Warningf("Try to save wrong object format (id not defined). Skip save this object. Board id: %s, object: %v", id, v)
			}
		} else {
			l.Log.Warningf("Try to save wrong object format (id not defined). Skip save this object. Board id: %s, object: %v", id, v)
		}
	}
	objectsByIdByte, err := json.Marshal(objectsById)
	if err != nil {
		return nil, err
	}
	doc.Set("id", id)
	doc.Set("objectsById", string(objectsByIdByte))
	_, err = b.db.InsertOne(BOARD_COLLECTION_NAME, doc)
	return validObjects, err
}

func (b *BoardRoutesManager) saveObjectsInBoard(boardId string, message *BoardWebsocketMessage) ([]any, error) {
	if len(message.Objects) == 0 {
		return nil, errors.New(fmt.Sprintf("Wrong message format. Can't save objects in board without objects. BoardId: %s", boardId))
	}
	mu.Lock()
	defer mu.Unlock()
	boardDoc, err := b.getBoardById(boardId)
	if err != nil {
		return nil, errors.Wrap(err, fmt.Sprintf("Error to get board with id: %s", boardId))
	}
	objectsByIdFiled := boardDoc.Get("objectsById")
	if objectsByIdFiled == nil {
		return nil, errors.Errorf("Board with id: %s has empty objectsById", boardId)
	}
	var objectsById map[string]interface{}
	var validObjects = make([]any, 0)
	if objectsByIdStr, ok := objectsByIdFiled.(string); ok {
		err := json.Unmarshal([]byte(objectsByIdStr), &objectsById)
		if err != nil {
			return nil, errors.Wrapf(err, "Can't parse to json data from db for board with id: %s", boardId)
		}
		for _, v := range message.Objects {
			if vMap, ok := v.(map[string]any); ok {
				if id, ok := vMap["id"].(string); ok {
					validObjects = append(validObjects, v)
					objectsById[id] = v
				} else {
					l.Log.Warningf("Try to save wrong object format (id not defined). Skip save this object. Board id: %s, object: %v", boardId, v)
				}
			} else {
				l.Log.Warningf("Try to save wrong object format (id not defined). Skip save this object. Board id: %s, object: %v", boardId, v)
			}
		}
		objectsByIdStr, err := json.Marshal(&objectsById)
		if err != nil {
			return nil, errors.New(fmt.Sprintf("Can't parse to json string. Can't save objects in board without objects. BoardId: %s", boardId))
		}
		updates := make(map[string]interface{})
		updates["objectsById"] = string(objectsByIdStr)
		err = b.db.Update(query.NewQuery(BOARD_COLLECTION_NAME).Where(query.Field("id").Eq(boardId)), updates)
		return validObjects, err
	} else {
		return nil, errors.Errorf("Wrong field format for board with id: %s", boardId)
	}
}

func (b *BoardRoutesManager) deleteObjectsFromBoard(id string, message *BoardWebsocketMessage) ([]any, error) {
	if len(message.Objects) == 0 {
		return nil, errors.New(fmt.Sprintf("Wrong message format. Can't delete objects in board without any object. BoardId: %s", id))
	}
	mu.Lock()
	defer mu.Unlock()
	boardDoc, err := b.getBoardById(id)
	if err != nil {
		return nil, errors.Wrap(err, fmt.Sprintf("Error to get board with id: %s", id))
	}
	objectsByIdFiled := boardDoc.Get("objectsById")
	if objectsByIdFiled == nil {
		return nil, errors.Errorf("Board with id: %s has empty objectsById field", id)
	}
	validIds := make([]any, 0)
	var objectsById map[string]interface{}
	if objectsByIdStr, ok := objectsByIdFiled.(string); ok {
		err := json.Unmarshal([]byte(objectsByIdStr), &objectsById)
		if err != nil {
			return nil, errors.Wrapf(err, "Can't parse to json data from db for board with id: %s", id)
		}
		for _, v := range message.Objects {
			if id, ok := v.(string); ok {
				_, ok := objectsById[id]
				if ok {
					validIds = append(validIds, id)
					delete(objectsById, id)
				}
			} else {
				l.Log.Warningf("Try to delete wrong id format (id is not string). Skip this object. Board id: %s, object id: %v", id, v)
			}
		}
		if len(validIds) == 0 {
			return validIds, nil
		}
		objectsByIdStr, err := json.Marshal(&objectsById)
		if err != nil {
			return nil, errors.New(fmt.Sprintf("Can't parse to json string. Can't save objects in board without objects. BoardId: %s", id))
		}
		updates := make(map[string]interface{})
		updates["objectsById"] = string(objectsByIdStr)
		err = b.db.Update(query.NewQuery(BOARD_COLLECTION_NAME).Where(query.Field("id").Eq(id)), updates)
		return validIds, err
	} else {
		return nil, errors.Errorf("Wrong field format for board with id: %s", id)
	}
}

func (b *BoardRoutesManager) sendToOthersClients(fromWS *ws_util.ThreadSafeWsWriter, message *BoardWebsocketMessage) error {
	boardInfo, err := b.boardInfoById.Load(fromWS.BoardId)
	if err != nil {
		return errors.Wrap(err, fmt.Sprintf("Can't find boardInfo for board id: %s", fromWS.BoardId))
	}
	boardInfo.WsByIds.Range(func(id string, ws *ws_util.ThreadSafeWsWriter) bool {
		if id != fromWS.Id {
			ws.WriteJSON(message)
		}
		return true
	})
	return nil
}
