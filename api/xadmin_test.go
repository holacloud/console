package api

import (
	"net/http"
	"strings"
	"testing"
)

func TestAdminServed(t *testing.T) {
	for name, dir := range map[string]string{"embedded": "", "disk": "../statics/www/"} {
		h := Build(dir, "test")
		for path, want := range map[string]string{
			"/xadmin/":           `id="admin"`,
			"/xadmin/app.js":     "XaLib",
			"/xadmin/lib.js":     "XaLib",
			"/xadmin/texts.js":   "XaTexts",
			"/xadmin/xadmin.css": ".xa-tabs",
		} {
			w := get(t, h, path, nil)
			if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), want) {
				t.Errorf("%s %s: status %d, without %q", name, path, w.Code, want)
			}
			if got := w.Header().Get("Content-Security-Policy"); !strings.Contains(got, "frame-ancestors 'none'") {
				t.Errorf("%s %s: Content-Security-Policy %q", name, path, got)
			}
		}
		// without the slash the relative links of the page would break
		if w := get(t, h, "/xadmin", nil); w.Code != http.StatusMovedPermanently || !strings.HasSuffix(w.Header().Get("Location"), "xadmin/") {
			t.Errorf("%s /xadmin: status %d, Location %q", name, w.Code, w.Header().Get("Location"))
		}
		// old links
		w := get(t, h, "/admin.html", nil)
		if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), "location.replace('xadmin/' + location.search + location.hash)") {
			t.Errorf("%s /admin.html: status %d, no redirect", name, w.Code)
		}
	}
	if w := get(t, Build("", "test"), "/", nil); w.Header().Get("X-Frame-Options") != "" {
		t.Error("/: only the administration refuses frames")
	}
}
