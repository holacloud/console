package api

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func get(t *testing.T, h http.Handler, path string, header map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	r := httptest.NewRequest("GET", path, nil)
	for k, v := range header {
		r.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestUIKitServed(t *testing.T) {
	h := Build("", "test") // embedded statics

	cases := map[string]string{
		"/ui/v1/hola-ui.js":  "text/javascript",
		"/ui/v1/hola-ui.css": "text/css",
		"/ui/v1/demo.html":   "text/html",
	}
	for path, ctype := range cases {
		w := get(t, h, path, nil)
		if w.Code != http.StatusOK {
			t.Fatalf("%s: status %d", path, w.Code)
		}
		if got := w.Header().Get("Content-Type"); !strings.HasPrefix(got, ctype) {
			t.Errorf("%s: Content-Type %q, want %s", path, got, ctype)
		}
		if got := w.Header().Get("Cache-Control"); got != "public, max-age=300" {
			t.Errorf("%s: Cache-Control %q", path, got)
		}
		if got := w.Header().Get("Access-Control-Allow-Origin"); got != "*" {
			t.Errorf("%s: Access-Control-Allow-Origin %q", path, got)
		}
		if w.Header().Get("Last-Modified") == "" {
			t.Errorf("%s: no Last-Modified", path)
		}
	}

	// the console page itself is not cached nor shared
	w := get(t, h, "/", nil)
	if w.Code != http.StatusOK || w.Header().Get("Cache-Control") != "" || w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Errorf("/: status %d, headers %v", w.Code, w.Header())
	}
}

func TestIfModifiedSince(t *testing.T) {
	h := Build("", "test")
	first := get(t, h, "/ui/v1/hola-ui.js", nil)
	lm := first.Header().Get("Last-Modified")

	if w := get(t, h, "/ui/v1/hola-ui.js", map[string]string{"If-Modified-Since": lm}); w.Code != http.StatusNotModified {
		t.Errorf("same deploy: status %d, want 304", w.Code)
	}
	// a copy from a previous deploy must be refreshed
	old := time.Now().Add(-24 * time.Hour).UTC().Format(http.TimeFormat)
	if w := get(t, h, "/ui/v1/hola-ui.js", map[string]string{"If-Modified-Since": old}); w.Code != http.StatusOK {
		t.Errorf("older copy: status %d, want 200", w.Code)
	}
	if w := get(t, h, "/ui/v1/hola-ui.js", map[string]string{"If-Modified-Since": "garbage"}); w.Code != http.StatusOK {
		t.Errorf("invalid date: status %d, want 200", w.Code)
	}
}
