package http_server

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"time"

	"ksp/connect/http_server/webrtc_routes_manager"
	l "ksp/connect/logger"

	"github.com/gin-gonic/gin"
)

type HttpServer struct {
	srv *http.Server
}

func NewHttpServer() (*HttpServer, error) {
	return &HttpServer{}, nil
}

func (s *HttpServer) Start(port int) {
	if l.Log.IsProductionMode() {
		gin.SetMode(gin.ReleaseMode)
	}
	router := gin.Default()
	router.Static("/web", "./web")
	router.Static("/assets", "./web/assets")
	webRTCRoutesManager, err := webrtc_routes_manager.NewWebRTCRoutesManager()
	if err == nil {
		webRTCRoutesManager.SetRoutes(router)
	} else {
		l.Log.Error("Error to init NewWebRTCRoutesManager", err)
	}
	//route_root.SetRoute(router, s.pool)
	//route_task_results.SetRoute(router, s.pool)

	s.srv = &http.Server{
		Addr:    fmt.Sprintf(":%v", port),
		Handler: router,
	}

	go func() {
		// service connections
		if err := s.srv.ListenAndServeTLS("cert/cert.pem", "cert/key.pem"); err != nil && err != http.ErrServerClosed {
			log.Printf("listen: %s\n", err)
		}
	}()
}

func (s *HttpServer) Stop() {
	if s == nil || s.srv == nil {
		l.Log.Print("Http server not initialized. Nothing to stop")
		return
	}
	defer func() {
		if err := recover(); err != nil {
			l.Log.ProcessPanic(err)
		}
	}()
	ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
	defer cancel()
	if err := s.srv.Shutdown(ctx); err != nil {
		l.Log.Error("Server Shutdown:", err)
	}
	// catching ctx.Done(). timeout of 5 seconds.
	select {
	case <-ctx.Done():
		l.Log.Trace("timeout of 1 seconds.")
	}
	l.Log.Trace("Try to stop wsServer")
	l.Log.Trace("wsServer stopped")
	s.srv = nil

}
