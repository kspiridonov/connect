package logger

import (
	"fmt"

	"github.com/pkg/errors"
)

type StackTracer interface {
	StackTrace() errors.StackTrace
}

type Causer interface {
	Cause() error
}

func GetStackTrace(err error) string {
	if st, ok := err.(StackTracer); ok {
		return fmt.Sprintf("%+v", st)
	}
	return ""
}
