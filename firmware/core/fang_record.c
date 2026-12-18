#include "fang_record.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

static void put16(uint8_t *p, uint16_t v) { p[0] = (uint8_t)v; p[1] = (uint8_t)(v >> 8); }
static uint16_t get16(const uint8_t *p) { return (uint16_t)(p[0] | (p[1] << 8)); }

static void putf(uint8_t *p, float f)
{
    uint32_t v;
    memcpy(&v, &f, sizeof v);
    for (int i = 0; i < 4; i++) p[i] = (uint8_t)(v >> (8 * i));
}

static float getf(const uint8_t *p)
{
    uint32_t v = 0;
    for (int i = 0; i < 4; i++) v |= (uint32_t)p[i] << (8 * i);
    float f;
    memcpy(&f, &v, sizeof f);
    return f;
}

void fang_record_pack(const fang_record_t *r, uint8_t out[FANG_RECORD_SIZE])
{
    put16(out + 0, r->id);
    out[2] = r->result;
    out[3] = r->water;
    putf(out + 4, r->trp);
    putf(out + 8, r->fuel);
    putf(out + 12, r->z_ohm);
    put16(out + 16, (uint16_t)r->temp_centi);
    put16(out + 18, r->vbat_mv);
}

void fang_record_unpack(const uint8_t in[FANG_RECORD_SIZE], fang_record_t *r)
{
    r->id = get16(in + 0);
    r->result = in[2];
    r->water = in[3];
    r->trp = getf(in + 4);
    r->fuel = getf(in + 8);
    r->z_ohm = getf(in + 12);
    r->temp_centi = (int16_t)get16(in + 16);
    r->vbat_mv = get16(in + 18);
}

/* Appends a number (or null) to buf at *len. Returns false if it doesn't fit. */
static bool num(char *buf, size_t n, size_t *len, const char *key, double v, const char *fmt)
{
    char tmp[48];
    int k = isfinite(v) ? snprintf(tmp, sizeof tmp, fmt, v) : snprintf(tmp, sizeof tmp, "null");
    int w = snprintf(buf + *len, n - *len, ",\"%s\":%s", key, tmp);
    if (k < 0 || w < 0 || (size_t)w >= n - *len) return false;
    *len += (size_t)w;
    return true;
}

int fang_record_json(const fang_record_t *r, const char *why, double led_ma, char *buf, size_t n)
{
    if (!buf || n == 0) return -1;
    size_t len = 0;
    int w = snprintf(buf, n, "{\"id\":%u,\"result\":%u,\"water\":%u,\"why\":\"", r->id, r->result, r->water);
    if (w < 0 || (size_t)w >= n) goto fail;
    len = (size_t)w;
    for (const char *c = why ? why : ""; *c; c++) {           /* escape the reason text */
        if (len + 3 >= n) goto fail;
        if (*c == '"' || *c == '\\') buf[len++] = '\\';
        buf[len++] = ((unsigned char)*c < 0x20) ? ' ' : *c;
    }
    if (len + 1 >= n) goto fail;
    buf[len++] = '"';
    buf[len] = 0;
    if (!num(buf, n, &len, "z_ohm", r->z_ohm, "%.4g")) goto fail;
    if (!num(buf, n, &len, "trp", r->trp, "%.4g")) goto fail;
    if (!num(buf, n, &len, "fuel", r->fuel, "%.4g")) goto fail;
    if (!num(buf, n, &len, "temp_c", r->temp_centi / 100.0, "%.2f")) goto fail;
    if (!num(buf, n, &len, "led_ma", led_ma, "%.1f")) goto fail;
    if (!num(buf, n, &len, "vbat", r->vbat_mv / 1000.0, "%.2f")) goto fail;
    if (len + 2 > n) goto fail;
    buf[len++] = '}';
    buf[len] = 0;
    return (int)len;
fail:
    buf[0] = 0;
    return -1;
}

void fang_log_push(fang_log_t *log, const fang_record_t *r)
{
    if (log->count > FANG_LOG_MAX) log->count = 0;            /* corrupted storage: start over */
    if (log->count == FANG_LOG_MAX) {
        memmove(log->rec[0], log->rec[1], (FANG_LOG_MAX - 1) * FANG_RECORD_SIZE);
        log->count--;
    }
    fang_record_pack(r, log->rec[log->count++]);
}

void fang_log_clear(fang_log_t *log) { memset(log, 0, sizeof *log); }

size_t fang_log_bytes(const fang_log_t *log, uint8_t *out, size_t n)
{
    uint8_t c = log->count > FANG_LOG_MAX ? 0 : log->count;
    size_t need = 1 + (size_t)c * FANG_RECORD_SIZE;
    if (n < need) return 0;
    out[0] = c;
    memcpy(out + 1, log->rec, (size_t)c * FANG_RECORD_SIZE);
    return need;
}
