const enc = encodeURIComponent;
Object.assign(api, {
  misPruebas: () => apiRequest('GET', '/api/pruebas/mias'),
  crearPrueba: (body) => apiRequest('POST', '/api/pruebas', body),
  publicarPrueba: (id) => apiRequest('POST', `/api/pruebas/${enc(id)}/publicar`),
  resultadosPrueba: (id) => apiRequest('GET', `/api/pruebas/${enc(id)}/resultados`),
  notasDeClase: (claseId) => apiRequest('GET', `/api/notas/clases/${enc(claseId)}`),
  calificarTarea: (tareaId, alumnoId, nota) =>
    apiRequest('PUT', `/api/tareas/${enc(tareaId)}/entrega/${enc(alumnoId)}/nota`, { nota }),
  pruebasDisponibles: () => apiRequest('GET', '/api/pruebas'),
  obtenerPrueba: (id) => apiRequest('GET', `/api/pruebas/${enc(id)}`),
  rendirPrueba: (id, respuestas) => apiRequest('POST', `/api/pruebas/${enc(id)}/rendir`, { respuestas }),
  misNotas: () => apiRequest('GET', '/api/notas/mias')
});
