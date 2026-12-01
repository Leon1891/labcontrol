-- El endpoint de capturas (contexto 'sistema', autorizado por token temporal)
-- necesita leer la captura anterior de la estación para detectar cambios de hardware.
CREATE POLICY capturas_sistema_select ON "capturas_hardware" FOR SELECT TO labcontrol_app
  USING (lc.es_sistema());
