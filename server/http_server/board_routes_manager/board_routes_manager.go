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

const BOARD_COLLECTION_NAME_PREFIX = "boards"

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
				boardDocs, err := b.getAllBoardObjectsById(boardId)
				if err != nil {
					errMsg := fmt.Sprintf("Error to get board with id: %s, error: %s", boardId, err.Error())
					l.Log.Error(errMsg, err)
					ws.WriteJSON(BoardWebsocketMessage{Event: "getObjectsError", Desc: errMsg})
					break
				}
				if boardDocs == nil {
					ws.WriteJSON(BoardWebsocketMessage{Event: "getObjectsOK"})
					break
				}
				objects := make([]any, 0)
				for _, v := range boardDocs {
					l.Log.Tracef("getObjectsOK. Board id: %s, object id: %s", boardId, v.Get("id"))
					data := v.Get("data")
					if data == nil {
						l.Log.Errorf("Some objects from board: %s has empty path", err, boardId)
						continue
					}
					if dataStr, ok := data.(string); ok {
						object := map[string]any{}
						err = json.Unmarshal([]byte(dataStr), &object)
						if err != nil {
							l.Log.Errorf("Can't parse string json to map structure, str: %s", err, dataStr)
						}
						objects = append(objects, object)
					} else {
						l.Log.Errorf("data property has wrong format for board with id: %s", err, boardId)
					}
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
	hasBoards, err := b.db.HasCollection(b.getCollNameById(id))
	return hasBoards, err
}

func (b *BoardRoutesManager) isObjectExistsInBoard(boardId, objectId string) (bool, error) {
	collName := b.getCollNameById(boardId)
	foundDocument, err := b.db.FindFirst(query.NewQuery(collName).Where(query.Field("id").Eq(objectId)))
	return foundDocument != nil, err
}

func (b *BoardRoutesManager) getAllBoardObjectsById(id string) ([]*document.Document, error) {
	collName := b.getCollNameById(id)
	exists, err := b.isBoardExists(id)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, nil
	}
	documents, err := b.db.FindAll(query.NewQuery(collName))
	return documents, err
}

func (b *BoardRoutesManager) addNewBoard(id string, message *BoardWebsocketMessage) ([]any, error) {
	if len(message.Objects) == 0 {
		return nil, errors.New(fmt.Sprintf("Wrong message format. Can't add new board without objects. BoardId: %s", id))
	}
	mu.Lock()
	defer mu.Unlock()
	err := b.createNewCollById(id)
	if err != nil {
		return nil, err
	}
	validObjects := make([]any, 0)
	docsForInsert := []*document.Document{}
	collName := b.getCollNameById(id)
	for _, v := range message.Objects {
		if vMap, ok := v.(map[string]any); ok {
			if id, ok := vMap["id"].(string); ok {
				vMapJsonByte, err := json.Marshal(vMap)
				if err == nil {
					validObjects = append(validObjects, v)
					doc := document.NewDocument()
					doc.Set("id", id)
					doc.Set("data", string(vMapJsonByte))
					docsForInsert = append(docsForInsert, doc)
				}
			} else {
				l.Log.Warningf("Try to save wrong object format (id not defined). Skip save this object. Board id: %s, object: %v", id, v)
			}
		} else {
			l.Log.Warningf("Try to save wrong object format (id not defined). Skip save this object. Board id: %s, object: %v", id, v)
		}
	}

	err = b.db.Insert(collName, docsForInsert...)
	return validObjects, err
}

func (b *BoardRoutesManager) saveObjectsInBoard(boardId string, message *BoardWebsocketMessage) ([]any, error) {
	if len(message.Objects) == 0 {
		return nil, errors.New(fmt.Sprintf("Wrong message format. Can't save objects in board without objects. BoardId: %s", boardId))
	}
	mu.Lock()
	defer mu.Unlock()
	exists, err := b.isBoardExists(boardId)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, errors.New(fmt.Sprintf("Board with id: %s doesn't exist", boardId))
	}
	var validObjects = make([]any, 0)
	callName := b.getCollNameById(boardId)
	for _, v := range message.Objects {
		if vMap, ok := v.(map[string]any); ok {
			if id, ok := vMap["id"].(string); ok {
				validObjects = append(validObjects, v)
				exists, err := b.isObjectExistsInBoard(boardId, id)
				if err != nil {
					l.Log.Errorf("Error to check object existense, boardId: %s", err, boardId)
					continue
				}
				vMapJsonByte, err := json.Marshal(&vMap)
				if err != nil {
					l.Log.Errorf("Error convert object to json, board: %s, object id: %s. Skip it\n", err, boardId, id)
					continue
				}
				if exists {
					updates := make(map[string]interface{})
					updates["data"] = string(vMapJsonByte)
					err = b.db.Update(query.NewQuery(callName).Where(query.Field("id").Eq(id)), updates)
					if err != nil {
						l.Log.Errorf("Error to update object with id: %s for board: %s", err, id, boardId)
					}
				} else {
					doc := document.NewDocument()
					doc.Set("id", id)
					doc.Set("data", string(vMapJsonByte))
					err = b.db.Insert(callName, doc)
					if err != nil {
						l.Log.Errorf("Error to insert object with id: %s for board: %s", err, id, boardId)
					}
				}
			} else {
				l.Log.Warningf("Try to save wrong object format (id not defined). Skip save this object. Board id: %s, object: %v", boardId, v)
			}
		} else {
			l.Log.Warningf("Try to save wrong object format (id not defined). Skip save this object. Board id: %s, object: %v", boardId, v)
		}
	}
	return validObjects, err
}

func (b *BoardRoutesManager) deleteObjectsFromBoard(boardId string, message *BoardWebsocketMessage) ([]any, error) {
	if len(message.Objects) == 0 {
		return nil, errors.New(fmt.Sprintf("Wrong message format. Can't delete objects in board without any object. BoardId: %s", boardId))
	}
	mu.Lock()
	defer mu.Unlock()
	validIds := make([]any, 0)
	callName := b.getCollNameById(boardId)
	for _, v := range message.Objects {
		if id, ok := v.(string); ok {
			objectExists, err := b.isObjectExistsInBoard(boardId, id)
			if err != nil {
				l.Log.Errorf("Error to check object existense, board id: %s\n", err, boardId)
				continue
			}
			if objectExists {
				validIds = append(validIds, id)
			}
		} else {
			l.Log.Warningf("Try to delete wrong id format (id is not string). Skip this object. Board id: %s, object id: %v", id, v)
		}
	}
	if len(validIds) == 0 {
		return validIds, nil
	}
	err := b.db.Delete(query.NewQuery(callName).Where(query.Field("id").In(validIds...)))
	return validIds, err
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

func (b *BoardRoutesManager) getCollNameById(id string) string {
	return BOARD_COLLECTION_NAME_PREFIX + "_" + id
}

func (b *BoardRoutesManager) createNewCollById(id string) error {
	return b.db.CreateCollection(b.getCollNameById(id))
}
