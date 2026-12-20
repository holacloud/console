package api

import (
	"context"
	"net/http"
	"time"

	"github.com/fulldump/box"
)

// IfModifiedSince answers 304 to conditional requests for content that has
// not changed since this process started (embedded statics have no file
// dates, so the start time is their Last-Modified). A copy older than the
// current deploy gets the full response, so a new release is picked up by
// browsers on their next revalidation.
func IfModifiedSince() box.I {

	deployTime := time.Now().UTC().Truncate(time.Second)
	lastModified := deployTime.Format(http.TimeFormat)

	return func(next box.H) box.H {
		return func(ctx context.Context) {

			r := box.GetRequest(ctx)
			if t, err := http.ParseTime(r.Header.Get("If-Modified-Since")); err == nil && !t.Before(deployTime) {
				box.GetResponse(ctx).WriteHeader(http.StatusNotModified)
				return
			}

			w := box.GetResponse(ctx)
			w.Header().Set("Last-Modified", lastModified)
			next(ctx)
		}
	}
}
