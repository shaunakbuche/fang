idf_component_register(SRCS "main.c" "drivers.c" "ble.c" "../../core/fang_core.c" "../../core/fang_record.c"
                       INCLUDE_DIRS "." "../../core"
                       REQUIRES driver esp_timer esp_adc bt nvs_flash)
