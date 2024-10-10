package main

import (
	"ksp/connect/http_server"
	l "ksp/connect/logger"
	"log"
	"os"
	"os/signal"
	"syscall"
)

func main() {
	port := 8081
	logMode := "TRACE"
	l.Log.SetLogLevel(logMode)
	l.Log.Infof("Start https server. Server port: %d, log mode: %s", port, logMode)
	server, err := http_server.NewHttpServer()
	if err != nil {
		l.Log.Errorf("Error to start http server. Error: %v", err, err.Error())
		return
	}
	server.Start(port)
	quit := make(chan os.Signal)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutdown Server ...")
}
