package webrtc_routes_manager

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"

	wsutil "ksp/connect/http_server/ws_util"
	l "ksp/connect/logger"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/gorilla/websocket"
	"github.com/pion/rtcp"
	"github.com/pion/webrtc/v4"
)

var upgrader = websocket.Upgrader{
	//check origin will check the cross region source (note : please not using in production)
	CheckOrigin: func(r *http.Request) bool {
		//Here we just allow the chrome extension client accessable (you should check this verify accourding your client source)
		return true
	},
}

type websocketMessage struct {
	Event string `json:"event"`
	Data  string `json:"data"`
}

type peerConnectionState struct {
	peerConnection *webrtc.PeerConnection
	websocket      *wsutil.ThreadSafeWsWriter
	clientIp       string
}

type AudioState int

const (
	AudioStateEnabled  AudioState = 0
	AudioStateSpeaking AudioState = 1
	AudioStateDisabled AudioState = 2
)

type StreamState struct {
	Id           string     `json:"id"`
	VideoEnabled bool       `json:"videoEnabled"`
	AudioState   AudioState `json:"audioState"`
}

type RequestStreamState struct {
	Id string `json:"id"`
}

type WebRTCRoutesManager struct {
	// lock for peerConnections and trackLocals
	listLock        sync.RWMutex
	peerConnections []peerConnectionState
	trackLocals     map[string]*webrtc.TrackLocalStaticRTP
	streamsState    map[string]*StreamState
	sharedStreamId  string
	validate        *validator.Validate
}

func NewWebRTCRoutesManager() (*WebRTCRoutesManager, error) {
	return &WebRTCRoutesManager{
		trackLocals:  map[string]*webrtc.TrackLocalStaticRTP{},
		streamsState: map[string]*StreamState{},
		validate:     validator.New(validator.WithRequiredStructEnabled())}, nil
}

func (w *WebRTCRoutesManager) SetRoutes(router *gin.Engine) {
	router.GET("/webrtc", func(c *gin.Context) {
		w.websocketHandler(c)
	})
	// request a keyframe every 3 seconds
	go func() {
		for range time.NewTicker(time.Second * 3).C {
			w.dispatchKeyFrame()
		}
	}()
}

func (w *WebRTCRoutesManager) Close() {
	//TODO implement
}

// Handle incoming websockets
func (w *WebRTCRoutesManager) websocketHandler(gCtx *gin.Context) {
	// Upgrade HTTP request to Websocket
	unsafeConn, err := upgrader.Upgrade(gCtx.Writer, gCtx.Request, nil)
	if err != nil {
		l.Log.Error("upgrade:", err)
		return
	}

	clientIp := unsafeConn.RemoteAddr().String()

	c := &wsutil.ThreadSafeWsWriter{Conn: unsafeConn, Mutex: sync.Mutex{}}

	// When this frame returns close the Websocket
	defer c.Close() //nolint

	if w.sharedStreamId != "" {
		w.sendSharedStreamId(w.sharedStreamId, c)
	}

	// Create new PeerConnection
	// Define ICE servers
	iceServers := []webrtc.ICEServer{
		{
			URLs: []string{"stun:stun.l.google.com:19302",
				"stun:stun1.l.google.com:19302",
				"stun:stun2.l.google.com:19302",
				"stun:stun3.l.google.com:19302",
				"stun:stun4.l.google.com:19302"},
		},
	}
	peerConnection, err := webrtc.NewPeerConnection(webrtc.Configuration{ICEServers: iceServers})
	if err != nil {
		l.Log.Error("Error to create new peer connection", err)
		return
	}

	// When this frame returns close the PeerConnection
	defer peerConnection.Close() //nolint

	// Accept one audio and one video track incoming
	for _, typ := range []webrtc.RTPCodecType{webrtc.RTPCodecTypeVideo, webrtc.RTPCodecTypeAudio} {
		if _, err := peerConnection.AddTransceiverFromKind(typ, webrtc.RTPTransceiverInit{
			Direction: webrtc.RTPTransceiverDirectionRecvonly,
		}); err != nil {
			l.Log.Error("Error to add incomint video and audio tracks", err)
			return
		}
	}

	// Add our new PeerConnection to global list
	w.listLock.Lock()
	w.peerConnections = append(w.peerConnections, peerConnectionState{peerConnection, c, clientIp})
	w.listLock.Unlock()

	// Trickle ICE. Emit server candidate to client
	peerConnection.OnICECandidate(func(i *webrtc.ICECandidate) {
		if i == nil {
			return
		}

		candidateString, err := json.Marshal(i.ToJSON())
		if err != nil {
			l.Log.Error("OnICECandidate: Error parse json", err)
			return
		}
		l.Log.Debugf("Send candidate event to client: %s", clientIp)
		if writeErr := c.WriteJSON(&websocketMessage{
			Event: "candidate",
			Data:  string(candidateString),
		}); writeErr != nil {
			l.Log.Error("Error write candidate event to client", writeErr)
		}
	})

	// If PeerConnection is closed remove it from global list
	peerConnection.OnConnectionStateChange(func(p webrtc.PeerConnectionState) {
		l.Log.Debugf("OnConnectionStateChange for: %s, state: %d \n", clientIp, p)
		switch p {
		case webrtc.PeerConnectionStateFailed:
			l.Log.Warningf("PeerConnectionStateFailed for: %s\n", clientIp)
			if err := peerConnection.Close(); err != nil {
				l.Log.Error("Error to close peer connection on PeerConnectionStateFailed event", err)
			}
		case webrtc.PeerConnectionStateClosed:
			l.Log.Debugf("PeerConnectionStateClosed for: %s\n", clientIp)
			w.signalPeerConnections()
		default:
		}
	})

	peerConnection.OnTrack(func(t *webrtc.TrackRemote, _ *webrtc.RTPReceiver) {
		// Create a track to fan out our incoming video to all peers
		l.Log.Debugf("Add track: %s from stream with id: %s", t.ID(), t.StreamID())
		trackLocal := w.addTrack(t)
		defer w.removeTrack(trackLocal)
		defer l.Log.Debugf("Remove track: %s", t.ID())
		buf := make([]byte, 1500)
		for {
			i, _, err := t.Read(buf)
			if err != nil {
				return
			}

			if _, err = trackLocal.Write(buf[:i]); err != nil {
				return
			}
		}
	})

	// Signal for the new PeerConnection
	w.signalPeerConnections()

	message := &websocketMessage{}
	for {
		_, raw, err := c.ReadMessage()
		if err != nil {
			l.Log.Error("Error read ws message", err)
			return
		} else if err := json.Unmarshal(raw, &message); err != nil {
			l.Log.Errorf("Error parse ws message: %s", err, string(raw))
			return
		}

		switch message.Event {
		case "candidate":
			l.Log.Debugf("Candidate event from client: %s", clientIp)
			candidate := webrtc.ICECandidateInit{}
			if err := json.Unmarshal([]byte(message.Data), &candidate); err != nil {
				l.Log.Errorf("Error parse candidate message: %s", err, message.Data)
				return
			}

			if err := peerConnection.AddICECandidate(candidate); err != nil {
				l.Log.Error("Error to add ICE Candidate", err)
				return
			}
		case "answer":
			l.Log.Debugf("Answer event from client: %s", clientIp)
			answer := webrtc.SessionDescription{}
			if err := json.Unmarshal([]byte(message.Data), &answer); err != nil {
				l.Log.Errorf("Error parse answer json: %s", err, message.Data)
				return
			}

			if err := peerConnection.SetRemoteDescription(answer); err != nil {
				l.Log.Errorf("Error to set answer(SetRemoteDescription): %s", err, message.Data)
				return
			}
		case "openshare":
			{
				l.Log.Debugf("Openshare event from client: %s, share stream id: %s", clientIp, message.Data)
				w.sharedStreamId = message.Data
				w.sendSharedStreamIdToAll(message.Data)
				for _, typ := range []webrtc.RTPCodecType{webrtc.RTPCodecTypeVideo, webrtc.RTPCodecTypeAudio} {
					if _, err := peerConnection.AddTransceiverFromKind(typ, webrtc.RTPTransceiverInit{
						Direction: webrtc.RTPTransceiverDirectionRecvonly,
					}); err != nil {
						l.Log.Error("Error to add incomint video and audio tracks", err)
						return
					}
				}

				w.signalPeerConnections()
			}
		case "closeshare":
			{
				l.Log.Debugf("Closeshare event from client: %s", clientIp)
				w.sharedStreamId = ""
				w.signalPeerConnections()
			}
		case "updateStreamState":
			l.Log.Debugf("UpdateStreamState event from client: %s", clientIp)
			//TODO rewrite json validation
			streamState := &StreamState{}
			if err := json.Unmarshal([]byte(message.Data), streamState); err != nil {
				l.Log.Errorf("Error parse updatestate json: %s", err, message.Data)
			} else {
				if streamState.Id != "" {
					if _, ok := w.streamsState[streamState.Id]; ok {
						w.streamsState[streamState.Id] = streamState
						w.sendStreamStateToAll(*streamState)
					} else {
						l.Log.Warningf("Stream with id: %s don't exists in local chache", streamState.Id)
					}

				}
			}
		case "requestStreamState":
			{
				l.Log.Debugf("RequestStreamState event from client: %s", clientIp)
				requestStreamState := RequestStreamState{}
				if err := json.Unmarshal([]byte(message.Data), &requestStreamState); err != nil {
					l.Log.Errorf("Error parse reqstreamstate json: %s", err, message.Data)
				} else if requestStreamState.Id != "" {
					streamState, ok := w.streamsState[requestStreamState.Id]
					if ok {
						streamStateByte, err := json.Marshal(streamState)
						if err != nil {
							l.Log.Errorf("Can't stringify streamState: %v", err, streamState)
						} else {
							c.WriteJSON(&websocketMessage{
								Event: "updateStreamState",
								Data:  string(streamStateByte),
							})
						}
					} else {
						l.Log.Warningf("Can't find stream state for id: %s. Skip", requestStreamState.Id)
					}
				} else {
					l.Log.Warningf("Undefined stream id in request stream state: %s. Skip", message.Data)
				}
			}
		}
	}
}

// Add to list of tracks and fire renegotation for all PeerConnections
func (w *WebRTCRoutesManager) addTrack(t *webrtc.TrackRemote) *webrtc.TrackLocalStaticRTP {
	w.listLock.Lock()
	defer func() {
		w.listLock.Unlock()
		/*if w.sharedStreamId != "" && w.sharedStreamId == t.StreamID() {
			go func() {
				l.Log.Debugf("Timeout after shared stream added")
				w.signalPeerConnections()
				time.Sleep(time.Second * 5)
				w.signalPeerConnections()
			}()
		} else {
			// Signal for the new PeerConnection
			w.signalPeerConnections()
		}*/
		go func() {
			l.Log.Debugf("Timeout after shared stream added")
			w.signalPeerConnections()
			time.Sleep(time.Second * 5)
			w.signalPeerConnections()
		}()
	}()

	// Create a new TrackLocal with the same codec as our incoming
	trackLocal, err := webrtc.NewTrackLocalStaticRTP(t.Codec().RTPCodecCapability, t.ID(), t.StreamID())
	if err != nil {
		panic(err)
	}

	w.trackLocals[t.ID()] = trackLocal
	streamStatus, ok := w.streamsState[t.StreamID()]
	if !ok {
		streamStatus = &StreamState{Id: t.StreamID(), VideoEnabled: true, AudioState: AudioStateEnabled}
		w.streamsState[t.StreamID()] = streamStatus
	}
	if trackLocal.Kind() == webrtc.RTPCodecTypeAudio {
		streamStatus.AudioState = AudioStateEnabled
	} else if trackLocal.Kind() == webrtc.RTPCodecTypeVideo {
		streamStatus.VideoEnabled = true
	}

	return trackLocal
}

// Remove from list of tracks and fire renegotation for all PeerConnections
func (w *WebRTCRoutesManager) removeTrack(t *webrtc.TrackLocalStaticRTP) {
	w.listLock.Lock()
	defer func() {
		w.listLock.Unlock()
		w.signalPeerConnections()
	}()
	l.Log.Debugf("removeTrack: %s", t.ID())
	delete(w.trackLocals, t.ID())
	delete(w.streamsState, t.StreamID())
}

// signalPeerConnections updates each PeerConnection so that it is getting all the expected media tracks
func (w *WebRTCRoutesManager) signalPeerConnections() {
	w.listLock.Lock()
	defer func() {
		w.listLock.Unlock()
		w.dispatchKeyFrame()
	}()

	attemptSync := func() (tryAgain bool) {
		for i := range w.peerConnections {
			if w.peerConnections[i].peerConnection.ConnectionState() == webrtc.PeerConnectionStateClosed {
				l.Log.Debugf("Peer connection is closed for client: %s. Remove it from peer connections list\n", w.peerConnections[i].clientIp)
				w.peerConnections = append(w.peerConnections[:i], w.peerConnections[i+1:]...)
				return true // We modified the slice, start from the beginning
			}

			// map of sender we already are seanding, so we don't double send
			existingSenders := map[string]bool{}

			for _, sender := range w.peerConnections[i].peerConnection.GetSenders() {
				if sender.Track() == nil {
					continue
				}

				existingSenders[sender.Track().ID()] = true

				// If we have a RTPSender that doesn't map to a existing track remove and signal
				if _, ok := w.trackLocals[sender.Track().ID()]; !ok {
					l.Log.Debugf("There is no tracks on server with id: %s. Remove it for client %s\n", sender.Track().ID(), w.peerConnections[i].clientIp)
					if err := w.peerConnections[i].peerConnection.RemoveTrack(sender); err != nil {
						return true
					}
				}
			}

			// Don't receive videos we are sending, make sure we don't have loopback
			for _, receiver := range w.peerConnections[i].peerConnection.GetReceivers() {
				if receiver.Track() == nil {
					continue
				}

				existingSenders[receiver.Track().ID()] = true
			}

			// Add all track we aren't sending yet to the PeerConnection
			for trackID := range w.trackLocals {
				if _, ok := existingSenders[trackID]; !ok {
					l.Log.Debugf("Add track with id: %s to client %s\n", trackID, w.peerConnections[i].clientIp)
					if _, err := w.peerConnections[i].peerConnection.AddTrack(w.trackLocals[trackID]); err != nil {
						return true
					}
				}
			}

			offer, err := w.peerConnections[i].peerConnection.CreateOffer(nil)
			if err != nil {
				return true
			}

			if err = w.peerConnections[i].peerConnection.SetLocalDescription(offer); err != nil {
				return true
			}

			offerString, err := json.Marshal(offer)
			if err != nil {
				return true
			}
			l.Log.Debugf("Send offer to client: %s", w.peerConnections[i].clientIp)
			if err = w.peerConnections[i].websocket.WriteJSON(&websocketMessage{
				Event: "offer",
				Data:  string(offerString),
			}); err != nil {
				return true
			}
		}

		return
	}

	for syncAttempt := 0; ; syncAttempt++ {
		if syncAttempt == 25 {
			// Release the lock and attempt a sync in 3 seconds. We might be blocking a RemoveTrack or AddTrack
			go func() {
				time.Sleep(time.Second * 3)
				w.signalPeerConnections()
			}()
			return
		}

		if !attemptSync() {
			break
		}
	}
}

func (w *WebRTCRoutesManager) sendSharedStreamIdToAll(sharedStreamId string) {
	for i := range w.peerConnections {
		if err := w.peerConnections[i].websocket.WriteJSON(&websocketMessage{
			Event: "sharedStreamId",
			Data:  sharedStreamId,
		}); err != nil {
			l.Log.Error("Error to send share track id.", err)
		}
	}
}

func (w *WebRTCRoutesManager) sendStreamStateToAll(streamState StreamState) {
	streamStateByte, err := json.Marshal(streamState)
	if err != nil {
		l.Log.Errorf("Can't stringify streamState: %v", err, streamState)
	} else {
		for i := range w.peerConnections {
			if err := w.peerConnections[i].websocket.WriteJSON(&websocketMessage{
				Event: "updateStreamState",
				Data:  string(streamStateByte),
			}); err != nil {
				l.Log.Error("Error to send share track id.", err)
			}
		}
	}
}

func (w *WebRTCRoutesManager) sendSharedStreamId(sharedStreamId string, websocket *wsutil.ThreadSafeWsWriter) {
	l.Log.Debugf("Send sharedStreamId: %s to client: %s", sharedStreamId, websocket.Conn.RemoteAddr())
	if err := websocket.WriteJSON(&websocketMessage{
		Event: "sharedStreamId",
		Data:  sharedStreamId,
	}); err != nil {
		l.Log.Error("Error to send share track id.", err)
	}
}

// dispatchKeyFrame sends a keyframe to all PeerConnections, used everytime a new user joins the call
func (w *WebRTCRoutesManager) dispatchKeyFrame() {
	w.listLock.Lock()
	defer w.listLock.Unlock()

	for i := range w.peerConnections {
		for _, receiver := range w.peerConnections[i].peerConnection.GetReceivers() {
			if receiver.Track() == nil {
				continue
			}

			_ = w.peerConnections[i].peerConnection.WriteRTCP([]rtcp.Packet{
				&rtcp.PictureLossIndication{
					MediaSSRC: uint32(receiver.Track().SSRC()),
				},
			})
		}
	}
}
