/* Minimal faithful SVG -> PNG renderer using librsvg + cairo.
 * Usage: render-svg input.svg output.png [scale]
 * Built with: gcc -O2 -o /tmp/render-svg render-svg.c \
 *   $(pkg-config --cflags --libs librsvg-2.0 cairo)
 */
#include <librsvg/rsvg.h>
#include <cairo.h>
#include <stdio.h>
#include <stdlib.h>

int main(int argc, char **argv) {
    if (argc < 3) {
        fprintf(stderr, "usage: %s input.svg output.png [scale]\n", argv[0]);
        return 2;
    }
    const char *in = argv[1];
    const char *out = argv[2];
    double scale = argc > 3 ? atof(argv[3]) : 2.0;

    GError *err = NULL;
    RsvgHandle *h = rsvg_handle_new_from_file(in, &err);
    if (!h) {
        fprintf(stderr, "rsvg open failed: %s\n", err ? err->message : "?");
        return 1;
    }

    gdouble w = 0, hgt = 0;
    if (!rsvg_handle_get_intrinsic_size_in_pixels(h, &w, &hgt) || w <= 0 || hgt <= 0) {
        fprintf(stderr, "could not determine intrinsic size\n");
        return 1;
    }

    int W = (int)(w * scale + 0.5);
    int H = (int)(hgt * scale + 0.5);

    cairo_surface_t *surf = cairo_image_surface_create(CAIRO_FORMAT_ARGB32, W, H);
    cairo_t *cr = cairo_create(surf);
    cairo_scale(cr, scale, scale);

    RsvgRectangle viewport = {0.0, 0.0, w, hgt};
    if (!rsvg_handle_render_document(h, cr, &viewport, &err)) {
        fprintf(stderr, "rsvg render failed: %s\n", err ? err->message : "?");
        return 1;
    }

    cairo_destroy(cr);
    cairo_status_t st = cairo_surface_write_to_png(surf, out);
    cairo_surface_destroy(surf);
    g_object_unref(h);

    if (st != CAIRO_STATUS_SUCCESS) {
        fprintf(stderr, "png write failed: %s\n", cairo_status_to_string(st));
        return 1;
    }
    printf("rendered %s -> %s (%dx%d, intrinsic %.2fx%.2f @ %.2fx)\n",
           in, out, W, H, w, hgt, scale);
    return 0;
}
