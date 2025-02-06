// Copyright 2015 The Gorilla WebSocket Authors. All rights reserved.
// Use of this source code is governed by a BSD-style
// license that can be found in the LICENSE file.

//go:build ignore
// +build ignore

package main

import (
	"bufio"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"log"
	"net/url"
	"os"
	"os/signal"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

var addr = "127.0.0.1:8081"
var path = "/ws/board/443361e6-0d1d-48d8-bc19-8fd3903de6e5"
var dataFilePath = "data.json"

type WebSocket struct {
	mu sync.Mutex
	c  *websocket.Conn
}

func (w *WebSocket) WriteMessage(messageType int, data []byte) error {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.c.WriteMessage(messageType, data)
}

func (w *WebSocket) WriteJSON(v interface{}) error {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.c.WriteJSON(v)
}

func main() {
	dialer := *websocket.DefaultDialer
	dialer.TLSClientConfig = &tls.Config{InsecureSkipVerify: true}

	interrupt := make(chan os.Signal, 1)
	signal.Notify(interrupt, os.Interrupt)

	u := url.URL{Scheme: "wss", Host: addr, Path: path}
	log.Printf("connecting to %s", u.String())

	c, _, err := dialer.Dial(u.String(), nil)
	if err != nil {
		log.Fatal("dial:", err)
	}
	defer c.Close()

	ws := &WebSocket{c: c}
	done := make(chan struct{})

	go func() {
		defer close(done)
		for {
			_, message, err := c.ReadMessage()
			if err != nil {
				log.Println("read:", err)
				return
			}
			log.Printf("recv: %s", message)
		}
	}()
	go writeSymbolsOnBoard(dataFilePath, ws)
	go sendMouseMoveEvents(ws)

	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-done:
			return
		case <-interrupt:
			log.Println("interrupt")

			// Cleanly close the connection by sending a close message and then
			// waiting (with timeout) for the server to close the connection.
			err := ws.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, ""))
			if err != nil {
				log.Println("write close:", err)
				return
			}
			select {
			case <-done:
			case <-time.After(time.Second):
			}
			return
		}
	}
}

func writeSymbolsOnBoard(dataFilePath string, c *WebSocket) {
	objects, err := getObjectsFromFile(dataFilePath)
	if err != nil {
		log.Fatalf("Error to load json: %s", err.Error())
	}
	fmt.Printf("Objects loaded from %s\n", dataFilePath)
	for {
		idsForDelete := []string{}
		for index, value := range objects {
			if valueMap, ok := value.(map[string]any); ok {
				if id, ok := valueMap["id"]; ok {
					if idString, ok := id.(string); ok {
						idsForDelete = append(idsForDelete, idString)
					}
				}
			}
			log.Printf("Send object #: %d", index)
			message := map[string]any{"event": "saveObjects", "objects": []any{value}}
			c.WriteJSON(message)
			time.Sleep(time.Millisecond * 600)
		}
		message := map[string]any{"event": "deleteObjects", "objects": idsForDelete}
		c.WriteJSON(message)
	}
}

func sendMouseMoveEvents(c *WebSocket) {
	for {
		for i := 0; i < 100; i++ {
			coord := map[string]any{"x": 10 + i*10, "y": 10 + i*10}
			message := map[string]any{"event": "mouseMove", "objects": []any{coord}}
			c.WriteJSON(message)
			time.Sleep(time.Millisecond * 30)
		}
	}
}

func getObjectsFromFile(dataFilePath string) ([]any, error) {
	file, err := os.Open(dataFilePath)
	if err != nil {
		return nil, err
	}
	decoder := json.NewDecoder(bufio.NewReader(file))
	var temp []any
	err = DeSerialize(decoder, &temp)
	return temp, nil
}

// DeSerialize decodes a serialized slice with JSON records
func DeSerialize(e *json.Decoder, slice interface{}) error {
	return e.Decode(slice)
}
