idf_component_register(SRCS "main.c" "drivers.c" "../../core/fang_core.c"
                       INCLUDE_DIRS "." "../../core"
                       REQUIRES driver esp_timer esp_adc)
