package ws_util

import (
	"sync"

	"github.com/gorilla/websocket"
)

// Helper to make Gorilla Websockets threadsafe
type ThreadSafeWsWriter struct {
	*websocket.Conn
	sync.Mutex
	Id      string
	BoardId string
}

func (t *ThreadSafeWsWriter) WriteJSON(v interface{}) error {
	t.Lock()
	defer t.Unlock()

	return t.Conn.WriteJSON(v)
}
