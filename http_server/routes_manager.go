package http_server

import "github.com/gin-gonic/gin"

type RoutesManager interface {
	SetRoutes(router *gin.Engine)
	Close()
}
