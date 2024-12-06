package core

import (
	"sync"

	"github.com/pkg/errors"
)

func NewSyncMap[T interface{}]() *SyncMap[T] {
	return &SyncMap[T]{
		m: make(map[string]*T),
	}
}

type SyncMap[T interface{}] struct {
	mx sync.RWMutex
	m  map[string]*T
}

func (c *SyncMap[T]) Load(key string) (*T, error) {
	c.mx.RLock()
	defer c.mx.RUnlock()
	val, ok := c.m[key]
	if ok {
		return val, nil
	} else {
		return val, errors.New("Not found")
	}
}

func (c *SyncMap[T]) Store(key string, value *T) {
	c.mx.Lock()
	defer c.mx.Unlock()
	c.m[key] = value
}
func (c *SyncMap[T]) Delete(key string) {
	c.mx.Lock()
	defer c.mx.Unlock()
	delete(c.m, key)
}

func (c *SyncMap[T]) Range(proccess func(k string, v *T) bool) {
	c.mx.Lock()
	defer c.mx.Unlock()
	for k, v := range c.m {
		proccess(k, v)
	}
}

func (c *SyncMap[T]) DeleteAll() {
	c.mx.Lock()
	defer c.mx.Unlock()
	c.m = make(map[string]*T)
}

func (c *SyncMap[T]) IsEmpty() bool {
	c.mx.Lock()
	defer c.mx.Unlock()
	return len(c.m) == 0
}
func (c *SyncMap[T]) Size() int {
	c.mx.RLock()
	defer c.mx.RUnlock()
	return len(c.m)
}
