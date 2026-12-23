package api

import (
	"context"
	"strings"

	"github.com/fulldump/box"
)

// UIKitPrefix is where the shared hola-ui kit is served from
// (console.<domain>/ui/v1/hola-ui.css and hola-ui.js) to every service UI.
const UIKitPrefix = "/ui/"

// UIKitHeaders makes the shared kit cacheable for a short time (v1 receives
// compatible fixes in place, so browsers revalidate every few minutes) and
// readable cross-origin, so service UIs on other platform hosts may load it
// with crossorigin="anonymous" and get real error messages.
func UIKitHeaders(next box.H) box.H {
	return func(ctx context.Context) {
		r := box.GetRequest(ctx)
		if strings.HasPrefix(r.URL.Path, UIKitPrefix) {
			h := box.GetResponse(ctx).Header()
			h.Set("Cache-Control", "public, max-age=300")
			h.Set("Access-Control-Allow-Origin", "*")
		}
		next(ctx)
	}
}

// AdminPrefix is the administration of the platform (statics/www/xadmin).
const AdminPrefix = "/xadmin/"

// AdminHeaders keeps the administration out of the frames of any page: a
// click on it runs with the session of a platform admin.
func AdminHeaders(next box.H) box.H {
	return func(ctx context.Context) {
		r := box.GetRequest(ctx)
		if strings.HasPrefix(r.URL.Path, AdminPrefix) {
			h := box.GetResponse(ctx).Header()
			h.Set("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
			h.Set("X-Frame-Options", "DENY")
			h.Set("X-Content-Type-Options", "nosniff")
		}
		next(ctx)
	}
}
