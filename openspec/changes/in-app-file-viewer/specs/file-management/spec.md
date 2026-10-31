# Spec Delta: file-management

## ADDED Requirements

### Requirement: Visualización In-App Multi-Formato
El sistema DEBE (SHALL) proveer un visor interactivo integrado a pantalla completa (overlay) para reproducir y examinar documentos PDF, imágenes, videos locales, audios y recursos externos sin abandonar la interfaz ni abrir pestañas externas descontextualizadas.

#### Scenario: Visualización interactiva de documento PDF
- **WHEN** el estudiante o docente pulsa la acción de ver en un archivo con tipo MIME `application/pdf`
- **THEN** el sistema abre el visor in-app y renderiza el documento mediante canvas de alta resolución con controles de zoom (+/-), ajuste de ancho y desplazamiento vertical de páginas

#### Scenario: Visualización de imágenes
- **WHEN** el usuario pulsa ver en un archivo con formato de imagen (PNG, JPG, WebP o SVG)
- **THEN** el sistema presenta la imagen centrada sobre una superficie de contraste con soporte de escala adaptativa

#### Scenario: Reproducción de video local y control en línea
- **WHEN** el usuario pulsa ver en un archivo de video local (MP4 o WebM)
- **THEN** el sistema inicializa un reproductor HTML5 con controles integrados y atributo `playsinline` activo para evitar la captura forzada a pantalla completa del sistema operativo móvil

#### Scenario: Reproducción de enlaces multimedia externos
- **WHEN** el usuario pulsa ver en un recurso registrado como enlace externo a YouTube o Vimeo
- **THEN** el sistema renderiza un marco embebido seguro (`iframe`) con origen `youtube-nocookie.com` o el reproductor oficial de Vimeo dentro del visor sin redirigir a aplicaciones externas

#### Scenario: Reproducción de archivos de audio
- **WHEN** el usuario pulsa ver en un archivo de audio (MP3, WAV u OGG)
- **THEN** el sistema despliega un reproductor con barra de progreso, tiempo transcurrido y metadatos del recurso

#### Scenario: Descarga de respaldo para formatos binarios no visualizables
- **WHEN** el archivo posee un formato no soportado directamente para renderizado en navegador
- **THEN** el sistema muestra una tarjeta descriptiva con metadatos y un botón de acción para descargar el archivo directamente

### Requirement: Preservación de Navegación y Sesión PWA en Visualización
El sistema DEBE (SHALL) sincronizar la apertura del visor in-app con la History API del navegador mediante estados históricos (`popstate`), garantizando que la acción de retroceso del dispositivo cierre el visor suavemente sin abandonar la evaluación ni la PWA instalada.

#### Scenario: Retroceso mediante botón físico o gesto del celular
- **WHEN** el estudiante visualiza un archivo dentro del visor in-app en un dispositivo móvil y presiona el botón físico o gesto de "Atrás"
- **THEN** el sistema intercepta el evento `popstate`, cierra el visor inmediatamente y mantiene visible la evaluación `/e/[id]` con su estado intacto

#### Scenario: Cierre manual mediante botón de volver o escape
- **WHEN** el usuario pulsa el botón "Volver a la evaluación", el botón de cierre o presiona la tecla Escape
- **THEN** el sistema sincroniza el historial del navegador reversando el estado añadido y cierra el visor in-app

#### Scenario: Bloqueo de desplazamiento de fondo mientras el visor está activo
- **WHEN** el visor in-app se encuentra abierto
- **THEN** el sistema bloquea el desplazamiento del cuerpo de la página evitando desplazamientos accidentales de la vista inferior
