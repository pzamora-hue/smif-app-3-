-- Supabase expone las tablas del esquema public por su API REST.
-- Con RLS activado y sin políticas, esa API no puede leer nada; el servidor
-- (rol postgres, dueño de las tablas) sigue funcionando igual.
ALTER TABLE usuarios           ENABLE ROW LEVEL SECURITY;
ALTER TABLE estudiantes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE cursos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE clases             ENABLE ROW LEVEL SECURITY;
ALTER TABLE clase_alumnos      ENABLE ROW LEVEL SECURITY;
ALTER TABLE tareas             ENABLE ROW LEVEL SECURITY;
ALTER TABLE tareas_hechas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE pruebas            ENABLE ROW LEVEL SECURITY;
ALTER TABLE preguntas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE resultados_pruebas ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF to_regclass('public.session') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.session ENABLE ROW LEVEL SECURITY';
  END IF;
END $$;
