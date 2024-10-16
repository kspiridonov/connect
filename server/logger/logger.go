package logger

import (
	"fmt"
	"log"
	"os"
	"runtime"
	"runtime/debug"
	"strings"
	"sync"
)

type logger struct {
	level      string
	levels     map[string]int
	traceLog   *log.Logger
	debugLog   *log.Logger
	infoLog    *log.Logger
	warningLog *log.Logger
	errorLog   *log.Logger
	printLog   *log.Logger
	mu         sync.RWMutex
}

var Log *logger = newLog("error")

func newLog(level string) *logger {
	levels := map[string]int{"TRACE": 0, "DEBUG": 1, "INFO": 2, "WARNING": 3, "ERROR": 4}
	traceLog := log.New(os.Stdout, "[tr] ", log.Ldate|log.Ltime|log.Lmicroseconds|log.Lmsgprefix)
	debugLog := log.New(os.Stdout, "[dbg] ", log.Ldate|log.Ltime|log.Lmicroseconds|log.Lmsgprefix)
	infoLog := log.New(os.Stdout, "[inf] ", log.Ldate|log.Ltime|log.Lmicroseconds|log.Lmsgprefix)
	warningLog := log.New(os.Stderr, "[warn] ", log.Ldate|log.Ltime|log.Lmicroseconds|log.Llongfile|log.Lmsgprefix)
	errorLog := log.New(os.Stderr, "[err] ", log.Ldate|log.Ltime|log.Lmicroseconds|log.Lmsgprefix)
	printLog := log.New(os.Stdout, "", 0)
	return &logger{
		level:      strings.ToUpper(level),
		traceLog:   traceLog,
		debugLog:   debugLog,
		warningLog: warningLog,
		infoLog:    infoLog,
		errorLog:   errorLog,
		printLog:   printLog,
		levels:     levels,
	}
}

func (l *logger) IsTraceEnabled() bool {
	return l.levels[l.getLogLevel()] <= l.levels["TRACE"]
}

func (l *logger) Trace(message string) {

	if l.levels[l.getLogLevel()] <= l.levels["TRACE"] {
		l.traceLog.Println("[" + l.getCallerString() + "] " + message)
	}
}
func (l *logger) Debug(message string) {
	if l.levels[l.getLogLevel()] <= l.levels["DEBUG"] {
		l.debugLog.Println("[" + l.getCallerString() + "] " + message)
	}
}
func (l *logger) Info(message string) {
	if l.levels[l.getLogLevel()] <= l.levels["INFO"] {
		l.infoLog.Println("[" + l.getCallerString() + "] " + message)
	}
}
func (l *logger) Warning(message string) {
	if l.levels[l.getLogLevel()] <= l.levels["WARNING"] {
		l.warningLog.Println("[" + l.getCallerString() + "] " + message)
	}
}
func (l *logger) Error(message string, err error) {
	if l.levels[l.getLogLevel()] <= l.levels["ERROR"] {
		stacktrace := ""
		caller := ""
		//		if l.levels[l.getLogLevel()] <= l.levels["DEBUG"] {
		stacktrace = ", stacktrace: " + GetStackTrace(err)
		caller = "[" + l.getCallerString() + "] "
		//		}
		l.errorLog.Println(caller + message + stacktrace)
	}
}

func (l *logger) Print(message string) {
	l.printLog.Println(message)
}

// =====================================================================
func (l *logger) trace(message string) {
	if l.levels[l.getLogLevel()] <= l.levels["TRACE"] {
		l.traceLog.Println("[" + l.getCallerString1() + "] " + message)
	}
}
func (l *logger) debug(message string) {
	if l.levels[l.getLogLevel()] <= l.levels["DEBUG"] {
		l.debugLog.Println("[" + l.getCallerString1() + "] " + message)
	}
}
func (l *logger) info(message string) {
	if l.levels[l.getLogLevel()] <= l.levels["INFO"] {
		l.infoLog.Println("[" + l.getCallerString1() + "] " + message)
	}
}
func (l *logger) warning(message string) {
	if l.levels[l.getLogLevel()] <= l.levels["WARNING"] {
		l.warningLog.Println("[" + l.getCallerString1() + "] " + message)
	}
}
func (l *logger) error(message string, err error) {
	if l.levels[l.getLogLevel()] <= l.levels["ERROR"] {
		l.errorLog.Println("[" + l.getCallerString1() + "] " + message + ", stacktrace: " + GetStackTrace(err))
	}
}

func (l *logger) print(message string) {
	l.printLog.Println(message)
}

func (l *logger) Tracef(format string, a ...any) {
	l.trace(fmt.Sprintf(format, a...))
}
func (l *logger) Debugf(format string, a ...any) {
	l.debug(fmt.Sprintf(format, a...))
}
func (l *logger) Infof(format string, a ...any) {
	l.info(fmt.Sprintf(format, a...))
}
func (l *logger) Warningf(format string, a ...any) {
	l.warning(fmt.Sprintf(format, a...))
}
func (l *logger) Printf(format string, a ...any) {
	l.print(fmt.Sprintf(format, a...))
}
func (l *logger) Errorf(format string, err error, a ...any) {
	l.error(fmt.Sprintf(format, a...), err)
}

func (l *logger) getCallerString() string {
	_, file, no, ok := runtime.Caller(2)
	if ok {
		if len(file) > 15 {
			file = "..." + file[len(file)-15:]
		}
		return fmt.Sprintf("%s:%d", file, no)
	}
	return ""
}
func (l *logger) getCallerString1() string {
	_, file, no, ok := runtime.Caller(3)
	if ok {
		if len(file) > 15 {
			file = "..." + file[len(file)-15:]
		}
		return fmt.Sprintf("%s:%d", file, no)
	}
	return ""
}

func (l *logger) IsTraceLogLevel() bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.level == "TRACE"
}

func (l *logger) IsDebugLogLevel() bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.level == "DEBUG"
}

func (l *logger) IsProductionMode() bool {
	return !l.IsTraceLogLevel() && !l.IsDebugLogLevel()
}

func (l *logger) SetLogLevel(logLevel string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	_logLevel := strings.ToUpper(logLevel)
	_, ok := l.levels[_logLevel]
	if ok {
		l.level = _logLevel
	} else {
		fmt.Printf("Undefined log level: %v\n", logLevel)
	}
}

func (l *logger) ProcessPanic(err interface{}) {
	if l != nil {
		l.errorLog.Println("["+l.getCallerString()+"] ", fmt.Sprintf("panic: %v", err), "\n"+string(debug.Stack()))
	} else {
		fmt.Printf("Panic: %v, stack: \n %v", err, string(debug.Stack()))
	}
}

func (l *logger) getLogLevel() string {
	l.mu.RLock()
	defer l.mu.RUnlock()
	return l.level
}
