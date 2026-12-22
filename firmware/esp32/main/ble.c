/* FANG Bluetooth Low Energy link on the ESP32-S3's NimBLE host. See ble.h for the service layout. */
#include "ble.h"
#include <stdio.h>
#include <string.h>
#include "esp_log.h"
#include "esp_mac.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "host/ble_hs.h"
#include "host/util/util.h"
#include "nimble/nimble_port.h"
#include "nimble/nimble_port_freertos.h"
#include "services/gap/ble_svc_gap.h"
#include "services/gatt/ble_svc_gatt.h"

static const char *TAG = "fang_ble";

/* 46414e47-00XX-4c2a-9d3e-2b8f6a1c7e50, bytes in the little-endian order NimBLE expects */
#define FANG_UUID(x) BLE_UUID128_INIT(0x50, 0x7e, 0x1c, 0x6a, 0x8f, 0x2b, 0x3e, 0x9d, 0x2a, 0x4c, (x), 0x00, 0x47, 0x4e, 0x41, 0x46)
static const ble_uuid128_t SVC_UUID = FANG_UUID(0x01);
static const ble_uuid128_t CHR_RESULT = FANG_UUID(0x02);
static const ble_uuid128_t CHR_RECORD = FANG_UUID(0x03);
static const ble_uuid128_t CHR_HISTORY = FANG_UUID(0x04);
static const ble_uuid128_t CHR_COMMAND = FANG_UUID(0x05);

#define CMD_CLEAR_HISTORY 0x01
#define CMD_NEW_FUEL      0x02

static SemaphoreHandle_t s_lock;
static uint8_t s_summary[FANG_RECORD_SIZE];
static char s_json[256];
static bool s_have_record;
static fang_log_t *s_log;
static uint16_t s_result_handle;
static uint16_t s_conn = BLE_HS_CONN_HANDLE_NONE;
static volatile bool s_clear_requested, s_new_fuel_requested;
static uint8_t s_own_addr_type;
static bool s_started;

static void advertise(void);

static int append(struct os_mbuf *om, const void *data, size_t len)
{
    return os_mbuf_append(om, data, len) == 0 ? 0 : BLE_ATT_ERR_INSUFFICIENT_RES;
}

static int chr_access(uint16_t conn, uint16_t attr, struct ble_gatt_access_ctxt *ctxt, void *arg)
{
    (void)conn; (void)attr; (void)arg;
    const ble_uuid_t *u = ctxt->chr->uuid;
    int rc = BLE_ATT_ERR_UNLIKELY;
    if (ctxt->op == BLE_GATT_ACCESS_OP_READ_CHR) {
        xSemaphoreTake(s_lock, portMAX_DELAY);
        if (!s_have_record && ble_uuid_cmp(u, &CHR_HISTORY.u) != 0) {
            rc = 0;                                            /* nothing tested yet: empty value */
        } else if (ble_uuid_cmp(u, &CHR_RESULT.u) == 0) {
            rc = append(ctxt->om, s_summary, sizeof s_summary);
        } else if (ble_uuid_cmp(u, &CHR_RECORD.u) == 0) {
            rc = append(ctxt->om, s_json, strlen(s_json));     /* long reads: NimBLE serves each offset */
        } else if (ble_uuid_cmp(u, &CHR_HISTORY.u) == 0) {
            static uint8_t buf[1 + FANG_LOG_MAX * FANG_RECORD_SIZE];
            size_t n = s_log ? fang_log_bytes(s_log, buf, sizeof buf) : 0;
            if (n == 0) { buf[0] = 0; n = 1; }
            rc = append(ctxt->om, buf, n);
        }
        xSemaphoreGive(s_lock);
    } else if (ctxt->op == BLE_GATT_ACCESS_OP_WRITE_CHR && ble_uuid_cmp(u, &CHR_COMMAND.u) == 0) {
        uint8_t cmd = 0;
        uint16_t len = 0;
        if (OS_MBUF_PKTLEN(ctxt->om) != 1 || ble_hs_mbuf_to_flat(ctxt->om, &cmd, 1, &len) != 0) {
            rc = BLE_ATT_ERR_INVALID_ATTR_VALUE_LEN;
        } else if (cmd == CMD_CLEAR_HISTORY) {
            s_clear_requested = true;
            rc = 0;
        } else if (cmd == CMD_NEW_FUEL) {
            s_new_fuel_requested = true;
            rc = 0;
        } else {
            rc = BLE_ATT_ERR_REQ_NOT_SUPPORTED;
        }
    }
    return rc;
}

static const struct ble_gatt_svc_def SERVICES[] = {
    {
        .type = BLE_GATT_SVC_TYPE_PRIMARY,
        .uuid = &SVC_UUID.u,
        .characteristics = (struct ble_gatt_chr_def[]) {
            { .uuid = &CHR_RESULT.u, .access_cb = chr_access, .flags = BLE_GATT_CHR_F_READ | BLE_GATT_CHR_F_NOTIFY,
              .val_handle = &s_result_handle },
            { .uuid = &CHR_RECORD.u, .access_cb = chr_access, .flags = BLE_GATT_CHR_F_READ },
            { .uuid = &CHR_HISTORY.u, .access_cb = chr_access, .flags = BLE_GATT_CHR_F_READ },
            { .uuid = &CHR_COMMAND.u, .access_cb = chr_access, .flags = BLE_GATT_CHR_F_WRITE | BLE_GATT_CHR_F_WRITE_ENC },
            { 0 },
        },
    },
    { 0 },
};

static int gap_event(struct ble_gap_event *ev, void *arg)
{
    (void)arg;
    switch (ev->type) {
    case BLE_GAP_EVENT_CONNECT:
        if (ev->connect.status == 0) {
            s_conn = ev->connect.conn_handle;
            ESP_LOGI(TAG, "phone connected");
        } else {
            advertise();
        }
        break;
    case BLE_GAP_EVENT_DISCONNECT:
        s_conn = BLE_HS_CONN_HANDLE_NONE;
        ESP_LOGI(TAG, "phone disconnected");
        if (s_started) advertise();
        break;
    case BLE_GAP_EVENT_ADV_COMPLETE:
        if (s_started && s_conn == BLE_HS_CONN_HANDLE_NONE) advertise();
        break;
    case BLE_GAP_EVENT_REPEAT_PAIRING: {
        /* the phone forgot its bond: drop ours and pair again */
        struct ble_gap_conn_desc d;
        if (ble_gap_conn_find(ev->repeat_pairing.conn_handle, &d) == 0) ble_store_util_delete_peer(&d.peer_id_addr);
        return BLE_GAP_REPEAT_PAIRING_RETRY;
    }
    default:
        break;
    }
    return 0;
}

static void advertise(void)
{
    struct ble_hs_adv_fields f = { 0 };
    const char *name = ble_svc_gap_device_name();
    f.flags = BLE_HS_ADV_F_DISC_GEN | BLE_HS_ADV_F_BREDR_UNSUP;
    f.name = (const uint8_t *)name;
    f.name_len = (uint8_t)strlen(name);
    f.name_is_complete = 1;
    if (ble_gap_adv_set_fields(&f) != 0) return;

    struct ble_hs_adv_fields rsp = { 0 };     /* the 128-bit service UUID goes in the scan response */
    rsp.uuids128 = &SVC_UUID;
    rsp.num_uuids128 = 1;
    rsp.uuids128_is_complete = 1;
    if (ble_gap_adv_rsp_set_fields(&rsp) != 0) return;

    struct ble_gap_adv_params p = { 0 };
    p.conn_mode = BLE_GAP_CONN_MODE_UND;
    p.disc_mode = BLE_GAP_DISC_MODE_GEN;
    p.itvl_min = BLE_GAP_ADV_ITVL_MS(30);     /* fast: the advertising window after a test is short */
    p.itvl_max = BLE_GAP_ADV_ITVL_MS(40);
    int rc = ble_gap_adv_start(s_own_addr_type, NULL, BLE_HS_FOREVER, &p, gap_event, NULL);
    if (rc != 0 && rc != BLE_HS_EALREADY) ESP_LOGW(TAG, "advertising failed: %d", rc);
}

static void on_sync(void)
{
    if (ble_hs_util_ensure_addr(0) != 0 || ble_hs_id_infer_auto(0, &s_own_addr_type) != 0) {
        ESP_LOGE(TAG, "no Bluetooth address");
        return;
    }
    advertise();
}

static void on_reset(int reason) { ESP_LOGW(TAG, "host reset: %d", reason); }

static void host_task(void *param)
{
    (void)param;
    nimble_port_run();                        /* returns after nimble_port_stop() */
    nimble_port_freertos_deinit();
}

void ble_store_config_init(void);             /* NimBLE's NVS-backed bond store */

void fang_ble_set_record(const fang_record_t *r, const char *json)
{
    if (!s_lock) s_lock = xSemaphoreCreateMutex();
    xSemaphoreTake(s_lock, portMAX_DELAY);
    fang_record_pack(r, s_summary);
    snprintf(s_json, sizeof s_json, "%s", json ? json : "");
    s_have_record = true;
    xSemaphoreGive(s_lock);
    if (s_started && s_result_handle) ble_gatts_chr_updated(s_result_handle);   /* notify a subscribed phone */
}

void fang_ble_start(fang_log_t *log)
{
    if (!s_lock) s_lock = xSemaphoreCreateMutex();
    s_log = log;
    if (nimble_port_init() != ESP_OK) {
        ESP_LOGE(TAG, "NimBLE init failed");
        return;
    }
    ble_hs_cfg.sync_cb = on_sync;
    ble_hs_cfg.reset_cb = on_reset;
    ble_hs_cfg.store_status_cb = ble_store_util_status_rr;
    ble_hs_cfg.sm_io_cap = BLE_SM_IO_CAP_NO_IO;   /* the cup has no screen: "just works" pairing */
    ble_hs_cfg.sm_bonding = 1;
    ble_hs_cfg.sm_sc = 1;
    ble_hs_cfg.sm_our_key_dist = BLE_SM_PAIR_KEY_DIST_ENC | BLE_SM_PAIR_KEY_DIST_ID;
    ble_hs_cfg.sm_their_key_dist = BLE_SM_PAIR_KEY_DIST_ENC | BLE_SM_PAIR_KEY_DIST_ID;

    ble_svc_gap_init();
    ble_svc_gatt_init();
    if (ble_gatts_count_cfg(SERVICES) != 0 || ble_gatts_add_svcs(SERVICES) != 0) {
        ESP_LOGE(TAG, "GATT table rejected");
        return;
    }
    uint8_t mac[6] = { 0 };
    esp_read_mac(mac, ESP_MAC_BT);
    char name[12];
    snprintf(name, sizeof name, "FANG-%02X%02X", mac[4], mac[5]);
    ble_svc_gap_device_name_set(name);
    ble_store_config_init();
    s_started = true;
    nimble_port_freertos_init(host_task);
}

bool fang_ble_connected(void) { return s_conn != BLE_HS_CONN_HANDLE_NONE; }

bool fang_ble_take_clear_request(void)
{
    bool r = s_clear_requested;
    s_clear_requested = false;
    return r;
}

bool fang_ble_take_new_fuel_request(void)
{
    bool r = s_new_fuel_requested;
    s_new_fuel_requested = false;
    return r;
}

void fang_ble_stop(void)
{
    if (!s_started) return;
    s_started = false;
    if (s_conn != BLE_HS_CONN_HANDLE_NONE) ble_gap_terminate(s_conn, BLE_ERR_REM_USER_CONN_TERM);
    ble_gap_adv_stop();
    if (nimble_port_stop() == 0) nimble_port_deinit();
}
