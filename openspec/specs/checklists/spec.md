# Checklists

## Purpose
Plantillas de checklist, revisiones propuestas con aprobación por calidad, carpetas y validación al cerrar tareas.

## Requirements

### Requirement: Plantillas de checklist
El sistema SHALL soportar plantillas de checklist con campos configurables. La primera versión (Revisión 0) SHALL requerir supervisión y aprobación de calidad antes de quedar publicada y disponible en selectores, búsqueda global, analíticas o asignaciones.

#### Scenario: Crear plantilla pendiente de aprobación
- **GIVEN** un admin o técnico en `/checklists/new`
- **WHEN** crea una nueva plantilla con campos
- **THEN** se crea la Revisión 0 en estado `proposed` (o `draft` si guarda borrador) sin publicar ítems y no aparece en dropdowns ni puede asignarse hasta ser aprobada por calidad

#### Scenario: Solo plantillas aprobadas en selectores y asignaciones
- **GIVEN** una plantilla sin revisión aprobada y otra con revisión aprobada
- **WHEN** se consultan plantillas para dropdowns de tareas, calendario, mantenimiento por horas, analíticas o búsqueda global
- **THEN** únicamente aparece la plantilla aprobada y el backend rechaza asignar plantillas no aprobadas

### Requirement: Revisiones propuestas
Las ediciones SHALL crear revisiones nombradas que calidad puede aprobar/rechazar.

#### Scenario: Calidad aprueba revisión
- **GIVEN** una revisión propuesta pendiente
- **WHEN** un usuario calidad la aprueba
- **THEN** la revisión se convierte en la versión activa

### Requirement: Carpetas de checklist
Las plantillas SHALL poder organizarse en carpetas jerárquicas opcionales.

#### Scenario: Mover plantilla a carpeta
- **GIVEN** una plantilla sin carpeta
- **WHEN** se mueve a la carpeta «Seguridad»
- **THEN** aparece dentro de esa carpeta en la lista

### Requirement: Checklist en cierre de tarea
Al cerrar una tarea con checklist asignado, el sistema SHALL validar completitud.

#### Scenario: Tarea con checklist incompleto
- **GIVEN** una tarea con checklist asignado con items pendientes
- **WHEN** se intenta completar la tarea
- **THEN** se muestra advertencia de checklist incompleto
