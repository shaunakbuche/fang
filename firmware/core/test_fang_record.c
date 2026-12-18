/* Host unit tests for the Bluetooth / USB test record (fang_record.c).
 *   cc -O2 -std=c99 -Wall -Wextra -Werror fang_record.c test_fang_record.c -lm -o record_tests && ./record_tests
 */
#include "fang_record.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

static int pass, fail;
#define CHECK(c, msg) do { if (c) { pass++; printf("  PASS  %s\n", msg); } else { fail++; printf("  FAIL  %s\n", msg); } } while (0)

static fang_record_t sample(uint16_t id)
{
    fang_record_t r = { .id = id, .result = 2, .water = 1, .trp = 1.25f, .fuel = 98.5f, .z_ohm = 34724.5f,
                        .temp_centi = -1234, .vbat_mv = 3912 };
    return r;
}

int main(void)
{
    puts("FANG record tests");

    /* 1. fixed little-endian layout */
    uint8_t b[FANG_RECORD_SIZE];
    fang_record_t r = sample(0x1234);
    fang_record_pack(&r, b);
    CHECK(b[0] == 0x34 && b[1] == 0x12 && b[2] == 2 && b[3] == 1, "id, result and water at offsets 0-3, little-endian");
    CHECK(b[18] == (3912 & 0xFF) && b[19] == (3912 >> 8), "battery mV at offset 18");
    CHECK(sizeof b == 20, "summary is 20 bytes: one notification at the default MTU");

    /* 2. round trip, including a negative temperature */
    fang_record_t u;
    fang_record_unpack(b, &u);
    CHECK(u.id == r.id && u.result == r.result && u.water == r.water && u.temp_centi == -1234 && u.vbat_mv == 3912,
          "integers survive pack/unpack (temperature -12.34 C)");
    CHECK(u.trp == r.trp && u.fuel == r.fuel && u.z_ohm == r.z_ohm, "floats survive pack/unpack exactly");

    /* 3. JSON line */
    char j[256];
    int n = fang_record_json(&r, "water with microbial growth: send a sample to the lab", 100.2, j, sizeof j);
    CHECK(n > 0 && (size_t)n == strlen(j), "JSON written and length returned");
    CHECK(strstr(j, "\"id\":4660") && strstr(j, "\"result\":2") && strstr(j, "\"temp_c\":-12.34") && strstr(j, "\"vbat\":3.91"),
          "JSON carries id, result, temperature and battery");
    CHECK(j[0] == '{' && j[n - 1] == '}', "JSON is one object");

    /* 4. no reading: NaN becomes null, so the phone's JSON parser doesn't choke */
    r.z_ohm = NAN;
    n = fang_record_json(&r, "", 0.0, j, sizeof j);
    CHECK(n > 0 && strstr(j, "\"z_ohm\":null") && !strstr(j, "nan"), "NaN impedance written as null");

    /* 5. quotes in the reason text are escaped */
    n = fang_record_json(&r, "say \"hi\"", 0.0, j, sizeof j);
    CHECK(n > 0 && strstr(j, "say \\\"hi\\\""), "quotes escaped");

    /* 6. too-small buffer fails safely */
    char tiny[20];
    n = fang_record_json(&r, "x", 0.0, tiny, sizeof tiny);
    CHECK(n == -1 && tiny[0] == 0, "short buffer returns -1 and an empty string");

    /* 7. history keeps the newest 25, oldest first */
    fang_log_t log;
    fang_log_clear(&log);
    for (uint16_t i = 1; i <= 30; i++) { fang_record_t s = sample(i); fang_log_push(&log, &s); }
    uint8_t out[1 + FANG_LOG_MAX * FANG_RECORD_SIZE];
    size_t len = fang_log_bytes(&log, out, sizeof out);
    fang_record_t first, last;
    fang_record_unpack(out + 1, &first);
    fang_record_unpack(out + 1 + (out[0] - 1) * FANG_RECORD_SIZE, &last);
    CHECK(out[0] == 25 && first.id == 6 && last.id == 30, "after 30 tests the history holds tests 6-30");
    CHECK(len == 501 && len <= 512, "history fits one Bluetooth attribute (501 of 512 bytes)");
    CHECK(fang_log_bytes(&log, out, 100) == 0, "history refuses a buffer that is too small");

    /* 8. corrupted count from storage is recovered */
    log.count = 200;
    fang_record_t s = sample(99);
    fang_log_push(&log, &s);
    CHECK(log.count == 1, "corrupted history count starts over");

    printf("%d passed, %d failed\n", pass, fail);
    return fail ? 1 : 0;
}
