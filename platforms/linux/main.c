// GTK 3 + WebKit 4.1, loaded at runtime so the development build can
// also open the offline player on systems with only a browser installed.
#include <dlfcn.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

typedef struct { int x, y, width, height; } WorkArea;

#define API_LIST(X) \
    X(void *, gdk_display_get_default, (void)) \
    X(void *, gdk_display_get_primary_monitor, (void *)) \
    X(void *, gdk_display_get_monitor, (void *, int)) \
    X(void, gdk_monitor_get_workarea, (void *, WorkArea *)) \
    X(int, gtk_init_check, (int *, char ***)) \
    X(void *, gtk_window_new, (int)) \
    X(void, gtk_window_set_title, (void *, const char *)) \
    X(void, gtk_window_set_default_size, (void *, int, int)) \
    X(void, gtk_container_add, (void *, void *)) \
    X(void, gtk_widget_show_all, (void *)) \
    X(void, gtk_main, (void)) \
    X(void, gtk_main_quit, (void)) \
    X(void *, gtk_file_chooser_dialog_new, (const char *, void *, int, const char *, ...)) \
    X(void, gtk_file_chooser_set_current_name, (void *, const char *)) \
    X(void, gtk_file_chooser_set_do_overwrite_confirmation, (void *, int)) \
    X(char *, gtk_file_chooser_get_uri, (void *)) \
    X(int, gtk_dialog_run, (void *)) \
    X(void, gtk_widget_destroy, (void *)) \
    X(void *, webkit_web_view_new, (void)) \
    X(void *, webkit_web_view_get_context, (void *)) \
    X(void *, webkit_web_view_get_settings, (void *)) \
    X(void, webkit_settings_set_enable_webgl, (void *, int)) \
    X(void, webkit_web_view_load_uri, (void *, const char *)) \
    X(void, webkit_download_set_allow_overwrite, (void *, int)) \
    X(void, webkit_download_set_destination, (void *, const char *)) \
    X(void, webkit_download_cancel, (void *)) \
    X(unsigned long, g_signal_connect_data, (void *, const char *, void (*)(void), void *, void *, int)) \
    X(char *, g_filename_to_uri, (const char *, const char *, void *)) \
    X(void, g_free, (void *))
#define DECLARE(ret, name, params) static ret (*name) params;
API_LIST(DECLARE)
#define BIND(ret, name, params) if (!(name = dlsym(RTLD_DEFAULT, #name))) return 0;
#define CONNECT(object, signal, fn, data) g_signal_connect_data(object, signal, (void (*)(void))fn, data, NULL, 0)

static int available(void) {
    int shared = RTLD_NOW | RTLD_GLOBAL;
    if (!dlopen("libgtk-3.so.0", shared)) return 0;
    if (!dlopen("libwebkit2gtk-4.1.so.0", shared) && !dlopen("libwebkit2gtk-4.0.so.37", shared)) return 0;
    API_LIST(BIND)
    return 1;
}

static int save(void *download, const char *filename, void *parent) {
    void *panel = gtk_file_chooser_dialog_new("Export", parent, 1, "Cancel", -6, "Save", -3, NULL);
    gtk_file_chooser_set_current_name(panel, filename);
    gtk_file_chooser_set_do_overwrite_confirmation(panel, 1);
    char *uri = gtk_dialog_run(panel) == -3 ? gtk_file_chooser_get_uri(panel) : NULL;
    gtk_widget_destroy(panel);
    if (uri) {
        webkit_download_set_allow_overwrite(download, 1);
        webkit_download_set_destination(download, uri);
        g_free(uri);
    } else webkit_download_cancel(download);
    return 1;
}
static void downloading(void *context, void *download, void *parent) {
    (void)context;
    CONNECT(download, "decide-destination", save, parent);
}

int main(int argc, char **argv) {
    char file[PATH_MAX];
    ssize_t size = readlink("/proc/self/exe", file, sizeof(file)-1);
    if (size < 0 || size >= (ssize_t)sizeof(file)-1) return 1;
    file[size] = 0;
    char *base = strrchr(file, '/');
    if (!base || (base-file)+sizeof("/index.html") > sizeof(file)) return 1;
    strcpy(base, "/index.html");
    if (access(file, R_OK) != 0) { perror(file); return 1; }
    if (!available() || !gtk_init_check(&argc, &argv)) {
        fputs("Slick: opening the offline game in your browser.\n", stderr);
        execlp("xdg-open", "xdg-open", file, (char *)NULL);
        perror("xdg-open");
        return 1;
    }
    void *window = gtk_window_new(0);
    void *display = gdk_display_get_default();
    void *monitor = gdk_display_get_primary_monitor(display);
    if (!monitor) monitor = gdk_display_get_monitor(display, 0);
    WorkArea area = {0, 0, 1280, 860};
    if (monitor) gdk_monitor_get_workarea(monitor, &area);
    gtk_window_set_default_size(window, area.width < 1280 ? area.width - 32 : 1240,
        area.height < 860 ? area.height - 72 : 780);
    gtk_window_set_title(window, "Slick");
    void *view = webkit_web_view_new();
    webkit_settings_set_enable_webgl(webkit_web_view_get_settings(view), 1);
    CONNECT(webkit_web_view_get_context(view), "download-started", downloading, window);
    CONNECT(window, "destroy", gtk_main_quit, NULL);
    gtk_container_add(window, view);
    char *url = g_filename_to_uri(file, NULL, NULL);
    if (!url) return 1;
    webkit_web_view_load_uri(view, url);
    g_free(url);
    gtk_widget_show_all(window);
    gtk_main();
    return 0;
}
