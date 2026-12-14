#define COBJMACROS
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shlwapi.h>
#include <shlobj.h>
#include <shellapi.h>
#include "WebView2.h"

typedef HRESULT (STDAPICALLTYPE *CreateEnvironment)(PCWSTR, PCWSTR,
    ICoreWebView2EnvironmentOptions *, ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *);

static HWND window;
static ICoreWebView2Controller *controller;
static ICoreWebView2 *web;
static WCHAR page[MAX_PATH], uri[3 * MAX_PATH + 16];

static void fallback(void) {
    if ((INT_PTR)ShellExecuteW(NULL, L"open", page, NULL, NULL, SW_SHOWNORMAL) <= 32)
        MessageBoxW(window, L"Install the WebView2 Runtime or open index.html in a browser.", L"Slick", MB_OK | MB_ICONERROR);
    DestroyWindow(window);
}
static void resize(void) {
    RECT bounds;
    if (controller && GetClientRect(window, &bounds))
        ICoreWebView2Controller_put_Bounds(controller, bounds);
}

// These completion handlers have static lifetime.
#define HANDLER(T, name, callback) \
    static HRESULT STDMETHODCALLTYPE name##_query(T *self, REFIID iid, void **out) { \
        if (!out) return E_POINTER; \
        *out = NULL; \
        if (!IsEqualIID(iid, &IID_IUnknown) && !IsEqualIID(iid, &IID_##T)) return E_NOINTERFACE; \
        *out = self; \
        return S_OK; \
    } \
    static ULONG STDMETHODCALLTYPE name##_retain(T *self) { (void)self; return 2; } \
    static ULONG STDMETHODCALLTYPE name##_release(T *self) { (void)self; return 1; } \
    static T##Vtbl name##_table = {name##_query, name##_retain, name##_release, callback}; \
    static T name = {&name##_table}

static HRESULT STDMETHODCALLTYPE ready(ICoreWebView2CreateCoreWebView2ControllerCompletedHandler *self,
                                        HRESULT status, ICoreWebView2Controller *result) {
    (void)self;
    if (FAILED(status) || !result) { fallback(); return S_OK; }
    controller = result;
    ICoreWebView2Controller_AddRef(controller);
    if (FAILED(ICoreWebView2Controller_get_CoreWebView2(controller, &web)) || !web) { fallback(); return S_OK; }
    resize();
    ICoreWebView2Controller_put_IsVisible(controller, TRUE);
    if (FAILED(ICoreWebView2_Navigate(web, uri))) { fallback(); return S_OK; }
    ICoreWebView2Controller_MoveFocus(controller, COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
    return S_OK;
}
HANDLER(ICoreWebView2CreateCoreWebView2ControllerCompletedHandler, onController, ready);

static HRESULT STDMETHODCALLTYPE created(ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *self,
                                          HRESULT status, ICoreWebView2Environment *result) {
    (void)self;
    if (FAILED(status) || !result ||
        FAILED(ICoreWebView2Environment_CreateCoreWebView2Controller(result, window, &onController))) fallback();
    return S_OK;
}
HANDLER(ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler, onEnvironment, created);

static LRESULT CALLBACK process(HWND hwnd, UINT event, WPARAM w, LPARAM l) {
    switch (event) {
    case WM_SIZE: resize(); return 0;
    case WM_SETFOCUS:
        if (controller) ICoreWebView2Controller_MoveFocus(controller, COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
        return 0;
    case WM_DESTROY: PostQuitMessage(0); return 0;
    }
    return DefWindowProcW(hwnd, event, w, l);
}
int WINAPI wWinMain(HINSTANCE instance, HINSTANCE previous, PWSTR args, int show) {
    (void)previous; (void)args;
    if (FAILED(CoInitializeEx(NULL, COINIT_APARTMENTTHREADED))) return 1;
    SetProcessDPIAware();
    WCHAR folder[MAX_PATH], data[MAX_PATH], loader[MAX_PATH];
    DWORD len = GetModuleFileNameW(NULL, folder, MAX_PATH), capacity = ARRAYSIZE(uri);
    if (!len || len >= MAX_PATH || !PathRemoveFileSpecW(folder) ||
        !PathCombineW(page, folder, L"index.html") || !PathCombineW(loader, folder, L"WebView2Loader.dll") ||
        FAILED(UrlCreateFromPathW(page, uri, &capacity, 0))) return 1;
    WNDCLASSW wc = {0};
    wc.hInstance = instance;
    wc.lpszClassName = L"SlickPlayer";
    wc.lpfnWndProc = process;
    wc.hCursor = LoadCursorW(NULL, IDC_ARROW);
    wc.hIcon = LoadIconW(NULL, IDI_APPLICATION);
    if (!RegisterClassW(&wc)) return 1;
    RECT work = {0};
    int width = 1240, height = 780;
    if (SystemParametersInfoW(SPI_GETWORKAREA, 0, &work, 0)) {
        width = min(width, work.right - work.left - 32);
        height = min(height, work.bottom - work.top - 32);
    }
    window = CreateWindowW(wc.lpszClassName, L"Slick", WS_OVERLAPPEDWINDOW,
        CW_USEDEFAULT, CW_USEDEFAULT, width, height, NULL, NULL, instance, NULL);
    if (!window) return 1;
    ShowWindow(window, show);
    HMODULE dll = LoadLibraryW(loader);
    CreateEnvironment create = dll ? (CreateEnvironment)(void *)GetProcAddress(dll, "CreateCoreWebView2EnvironmentWithOptions") : NULL;
    if (!create || FAILED(SHGetFolderPathW(NULL, CSIDL_LOCAL_APPDATA, NULL, 0, data)) ||
        !PathAppendW(data, L"Slick") || FAILED(create(NULL, data, NULL, &onEnvironment))) fallback();
    MSG msg;
    while (GetMessageW(&msg, NULL, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    if (controller) ICoreWebView2Controller_Close(controller);
    if (web) ICoreWebView2_Release(web);
    if (controller) ICoreWebView2Controller_Release(controller);
    if (dll) FreeLibrary(dll);
    CoUninitialize();
    return 0;
}
