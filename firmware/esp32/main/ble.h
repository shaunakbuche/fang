/* FANG Bluetooth Low Energy link (NimBLE). After each test the cup advertises briefly so the phone app can
 * read the result and sync the on-device history. The phone can never start a test or switch on the UV LED:
 * only the TEST button does that.
 *
 * FANG service 46414e47-0001-4c2a-9d3e-2b8f6a1c7e50  ("FANG" in the first four bytes)
 *   ...0002  Last result   read, notify   20-byte summary (layout in core/fang_record.h)
 *   ...0003  Record        read           the last test as one JSON object (same as the USB line)
 *   ...0004  History       read           [count][count x 20-byte summaries], oldest first, up to 25 tests
 *   ...0005  Command       write (encrypted link)   0x01 = clear the history after the app has synced it
 *                                                    0x02 = new fuel load: take the fuel's glow ratio afresh
 *                                                           from the next clean dry test
 */
#pragma once
#include <stdbool.h>
#include "fang_record.h"

void fang_ble_set_record(const fang_record_t *r, const char *json);  /* before or after fang_ble_start() */
void fang_ble_start(fang_log_t *log);   /* init NimBLE and advertise; log is the history the phone reads */
bool fang_ble_connected(void);
bool fang_ble_take_clear_request(void); /* true once after the phone asked to clear the history */
bool fang_ble_take_new_fuel_request(void); /* true once after the phone said the fuel load changed */
void fang_ble_stop(void);
