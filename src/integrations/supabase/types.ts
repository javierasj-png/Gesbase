export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      actuaciones_1201: {
        Row: {
          created_at: string | null
          descripcion: string | null
          expediente_id: string
          fecha_programada: string | null
          fecha_real: string | null
          id: string
          observaciones: string | null
          plan_id: string | null
          registrado_por: string | null
          resultado: string | null
          tipo_accion: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          descripcion?: string | null
          expediente_id: string
          fecha_programada?: string | null
          fecha_real?: string | null
          id?: string
          observaciones?: string | null
          plan_id?: string | null
          registrado_por?: string | null
          resultado?: string | null
          tipo_accion: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          descripcion?: string | null
          expediente_id?: string
          fecha_programada?: string | null
          fecha_real?: string | null
          id?: string
          observaciones?: string | null
          plan_id?: string | null
          registrado_por?: string | null
          resultado?: string | null
          tipo_accion?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "actuaciones_1201_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes_1201"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "actuaciones_1201_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plan_1201"
            referencedColumns: ["id"]
          },
        ]
      }
      actuaciones_1603: {
        Row: {
          created_at: string | null
          expediente_id: string
          fecha_programada: string | null
          fecha_real: string | null
          id: string
          indice_prever: number | null
          km_recorridos: number | null
          observaciones: string | null
          registrado_por: string | null
          resultado: string | null
          tipo: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          expediente_id: string
          fecha_programada?: string | null
          fecha_real?: string | null
          id?: string
          indice_prever?: number | null
          km_recorridos?: number | null
          observaciones?: string | null
          registrado_por?: string | null
          resultado?: string | null
          tipo: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          expediente_id?: string
          fecha_programada?: string | null
          fecha_real?: string | null
          id?: string
          indice_prever?: number | null
          km_recorridos?: number | null
          observaciones?: string | null
          registrado_por?: string | null
          resultado?: string | null
          tipo?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "actuaciones_1603_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes_1603"
            referencedColumns: ["id"]
          },
        ]
      }
      actuaciones_plan_anual: {
        Row: {
          anio: number
          created_at: string | null
          fecha_real: string
          id: string
          indice_prever: number | null
          km_recorridos: number | null
          maquinista_id: string
          observaciones: string | null
          red: string | null
          registrado_por: string | null
          resultado: string | null
          tipo: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          anio: number
          created_at?: string | null
          fecha_real: string
          id?: string
          indice_prever?: number | null
          km_recorridos?: number | null
          maquinista_id: string
          observaciones?: string | null
          red?: string | null
          registrado_por?: string | null
          resultado?: string | null
          tipo: string
          updated_at?: string | null
        }
        Update: {
          anio?: number
          created_at?: string | null
          fecha_real?: string
          id?: string
          indice_prever?: number | null
          km_recorridos?: number | null
          maquinista_id?: string
          observaciones?: string | null
          red?: string | null
          registrado_por?: string | null
          resultado?: string | null
          tipo?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "actuaciones_plan_anual_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
        ]
      }
      base_assignments: {
        Row: {
          base_nombre: string
          created_at: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_nombre: string
          created_at?: string | null
          id?: string
          user_id: string
        }
        Update: {
          base_nombre?: string
          created_at?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      base_certificaciones: {
        Row: {
          aviso_dias: number | null
          base_id: string
          certificacion_id: string
          certificacion_nombre: string
          certificacion_tipo: string
          created_at: string | null
          id: string
          obligatoria: boolean | null
          periodo_inactividad_meses: number | null
          updated_at: string | null
          vigilar_vencimiento: boolean | null
        }
        ComputedFields: never
        Insert: {
          aviso_dias?: number | null
          base_id: string
          certificacion_id: string
          certificacion_nombre: string
          certificacion_tipo: string
          created_at?: string | null
          id?: string
          obligatoria?: boolean | null
          periodo_inactividad_meses?: number | null
          updated_at?: string | null
          vigilar_vencimiento?: boolean | null
        }
        Update: {
          aviso_dias?: number | null
          base_id?: string
          certificacion_id?: string
          certificacion_nombre?: string
          certificacion_tipo?: string
          created_at?: string | null
          id?: string
          obligatoria?: boolean | null
          periodo_inactividad_meses?: number | null
          updated_at?: string | null
          vigilar_vencimiento?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "base_certificaciones_base_id_fkey"
            columns: ["base_id"]
            isOneToOne: false
            referencedRelation: "bases_conduccion"
            referencedColumns: ["id"]
          },
        ]
      }
      bases_conduccion: {
        Row: {
          activa: boolean | null
          codigo: string | null
          created_at: string | null
          id: string
          nombre: string
          redes: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          activa?: boolean | null
          codigo?: string | null
          created_at?: string | null
          id?: string
          nombre: string
          redes?: string
          updated_at?: string | null
        }
        Update: {
          activa?: boolean | null
          codigo?: string | null
          created_at?: string | null
          id?: string
          nombre?: string
          redes?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      certificaciones: {
        Row: {
          created_at: string | null
          descripcion: string | null
          id: string
          nombre: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          descripcion?: string | null
          id: string
          nombre: string
          tipo: string
        }
        Update: {
          created_at?: string | null
          descripcion?: string | null
          id?: string
          nombre?: string
          tipo?: string
        }
        Relationships: []
      }
      chatbot_conocimiento: {
        Row: {
          activo: boolean
          categoria: string
          contenido: string
          created_at: string
          created_by: string | null
          id: string
          titulo: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          categoria?: string
          contenido: string
          created_at?: string
          created_by?: string | null
          id?: string
          titulo: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          activo?: boolean
          categoria?: string
          contenido?: string
          created_at?: string
          created_by?: string | null
          id?: string
          titulo?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      chatbot_preguntas: {
        Row: {
          created_at: string
          created_by: string | null
          estado: string
          id: string
          pregunta: string
          respondida_por: string | null
          respuesta: string | null
          respuesta_ia: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          estado?: string
          id?: string
          pregunta: string
          respondida_por?: string | null
          respuesta?: string | null
          respuesta_ia?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          estado?: string
          id?: string
          pregunta?: string
          respondida_por?: string | null
          respuesta?: string | null
          respuesta_ia?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      criterios_plan_anual: {
        Row: {
          acompanamientos_con_1201: number
          acompanamientos_por_red: number
          alcohol_anual: number
          anio: number
          created_at: string
          created_by: string | null
          drogas_cobertura_pct: number
          notas: string | null
          registro_km_minimo: number
          updated_at: string
          updated_by: string | null
          vigencia_1201_anios: number
        }
        ComputedFields: never
        Insert: {
          acompanamientos_con_1201?: number
          acompanamientos_por_red?: number
          alcohol_anual?: number
          anio: number
          created_at?: string
          created_by?: string | null
          drogas_cobertura_pct?: number
          notas?: string | null
          registro_km_minimo?: number
          updated_at?: string
          updated_by?: string | null
          vigencia_1201_anios?: number
        }
        Update: {
          acompanamientos_con_1201?: number
          acompanamientos_por_red?: number
          alcohol_anual?: number
          anio?: number
          created_at?: string
          created_by?: string | null
          drogas_cobertura_pct?: number
          notas?: string | null
          registro_km_minimo?: number
          updated_at?: string
          updated_by?: string | null
          vigencia_1201_anios?: number
        }
        Relationships: []
      }
      doc_actuaciones: {
        Row: {
          base_nombre: string
          canal: string | null
          comentario: string | null
          created_at: string
          created_by: string | null
          estado: string
          fecha_actuacion: string
          fecha_comunicacion: string | null
          id: string
          matricula: string | null
          no_computa: boolean
          nombre: string | null
          periodo: string
          referencia: string | null
          responsable: string
          updated_at: string
          updated_by: string | null
          vigencia_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          base_nombre: string
          canal?: string | null
          comentario?: string | null
          created_at?: string
          created_by?: string | null
          estado: string
          fecha_actuacion: string
          fecha_comunicacion?: string | null
          id?: string
          matricula?: string | null
          no_computa?: boolean
          nombre?: string | null
          periodo: string
          referencia?: string | null
          responsable: string
          updated_at?: string
          updated_by?: string | null
          vigencia_hasta?: string | null
        }
        Update: {
          base_nombre?: string
          canal?: string | null
          comentario?: string | null
          created_at?: string
          created_by?: string | null
          estado?: string
          fecha_actuacion?: string
          fecha_comunicacion?: string | null
          id?: string
          matricula?: string | null
          no_computa?: boolean
          nombre?: string | null
          periodo?: string
          referencia?: string | null
          responsable?: string
          updated_at?: string
          updated_by?: string | null
          vigencia_hasta?: string | null
        }
        Relationships: []
      }
      doc_detalle_agente: {
        Row: {
          created_at: string
          estado: string
          fecha_vigor: string | null
          id: string
          maquinista_id: string | null
          matricula: string
          nombre: string | null
          referencia: string
          sondeo_id: string
          tipo_documento: string | null
          titulo: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado: string
          fecha_vigor?: string | null
          id?: string
          maquinista_id?: string | null
          matricula: string
          nombre?: string | null
          referencia: string
          sondeo_id: string
          tipo_documento?: string | null
          titulo?: string | null
        }
        Update: {
          created_at?: string
          estado?: string
          fecha_vigor?: string | null
          id?: string
          maquinista_id?: string | null
          matricula?: string
          nombre?: string | null
          referencia?: string
          sondeo_id?: string
          tipo_documento?: string | null
          titulo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "doc_detalle_agente_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doc_detalle_agente_sondeo_id_fkey"
            columns: ["sondeo_id"]
            isOneToOne: false
            referencedRelation: "doc_sondeos"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_registros_agregados: {
        Row: {
          abiertos: number
          created_at: string
          fecha_vigor: string | null
          id: string
          incluidos: number
          leidos: number
          recibidos: number
          referencia: string
          sondeo_id: string
          tipo_documento: string | null
          titulo: string | null
        }
        ComputedFields: never
        Insert: {
          abiertos?: number
          created_at?: string
          fecha_vigor?: string | null
          id?: string
          incluidos?: number
          leidos?: number
          recibidos?: number
          referencia: string
          sondeo_id: string
          tipo_documento?: string | null
          titulo?: string | null
        }
        Update: {
          abiertos?: number
          created_at?: string
          fecha_vigor?: string | null
          id?: string
          incluidos?: number
          leidos?: number
          recibidos?: number
          referencia?: string
          sondeo_id?: string
          tipo_documento?: string | null
          titulo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "doc_registros_agregados_sondeo_id_fkey"
            columns: ["sondeo_id"]
            isOneToOne: false
            referencedRelation: "doc_sondeos"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_resumenes_maquinista: {
        Row: {
          abiertos: number | null
          asignados: number
          created_at: string
          id: string
          incluidos: number | null
          leidos: number | null
          leidos_total: number
          maquinista_id: string | null
          matricula: string
          nombre: string | null
          recibidos: number | null
          sondeo_id: string
        }
        ComputedFields: never
        Insert: {
          abiertos?: number | null
          asignados: number
          created_at?: string
          id?: string
          incluidos?: number | null
          leidos?: number | null
          leidos_total: number
          maquinista_id?: string | null
          matricula: string
          nombre?: string | null
          recibidos?: number | null
          sondeo_id: string
        }
        Update: {
          abiertos?: number | null
          asignados?: number
          created_at?: string
          id?: string
          incluidos?: number | null
          leidos?: number | null
          leidos_total?: number
          maquinista_id?: string | null
          matricula?: string
          nombre?: string | null
          recibidos?: number | null
          sondeo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doc_resumenes_maquinista_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doc_resumenes_maquinista_sondeo_id_fkey"
            columns: ["sondeo_id"]
            isOneToOne: false
            referencedRelation: "doc_sondeos"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_sondeos: {
        Row: {
          base_nombre: string
          created_at: string
          created_by: string | null
          fecha_sondeo: string
          hash_archivo: string | null
          id: string
          modo: string
          nombre_archivo: string | null
          observaciones: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          base_nombre: string
          created_at?: string
          created_by?: string | null
          fecha_sondeo: string
          hash_archivo?: string | null
          id?: string
          modo: string
          nombre_archivo?: string | null
          observaciones?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          base_nombre?: string
          created_at?: string
          created_by?: string | null
          fecha_sondeo?: string
          hash_archivo?: string | null
          id?: string
          modo?: string
          nombre_archivo?: string | null
          observaciones?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      expedientes_1201: {
        Row: {
          cerrado_por: string | null
          cierre_manual: boolean | null
          created_at: string | null
          created_by: string | null
          descripcion_suceso: string | null
          estado: string | null
          fecha_cierre: string | null
          fecha_fin_prevista: string | null
          fecha_primer_servicio: string
          fecha_suceso: string | null
          id: string
          id_suceso: string
          maquinista_id: string
          observaciones: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cerrado_por?: string | null
          cierre_manual?: boolean | null
          created_at?: string | null
          created_by?: string | null
          descripcion_suceso?: string | null
          estado?: string | null
          fecha_cierre?: string | null
          fecha_fin_prevista?: string | null
          fecha_primer_servicio: string
          fecha_suceso?: string | null
          id?: string
          id_suceso: string
          maquinista_id: string
          observaciones?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          cerrado_por?: string | null
          cierre_manual?: boolean | null
          created_at?: string | null
          created_by?: string | null
          descripcion_suceso?: string | null
          estado?: string | null
          fecha_cierre?: string | null
          fecha_fin_prevista?: string | null
          fecha_primer_servicio?: string
          fecha_suceso?: string | null
          id?: string
          id_suceso?: string
          maquinista_id?: string
          observaciones?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expedientes_1201_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
        ]
      }
      expedientes_1603: {
        Row: {
          cerrado_por: string | null
          cierre_manual: boolean | null
          created_at: string | null
          created_by: string | null
          estado: string | null
          fecha_cierre: string | null
          fecha_fin_prevista: string | null
          fecha_inicio: string
          fecha_primer_servicio: string | null
          id: string
          maquinista_id: string
          observaciones: string | null
          tipo: string
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cerrado_por?: string | null
          cierre_manual?: boolean | null
          created_at?: string | null
          created_by?: string | null
          estado?: string | null
          fecha_cierre?: string | null
          fecha_fin_prevista?: string | null
          fecha_inicio: string
          fecha_primer_servicio?: string | null
          id?: string
          maquinista_id: string
          observaciones?: string | null
          tipo: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          cerrado_por?: string | null
          cierre_manual?: boolean | null
          created_at?: string | null
          created_by?: string | null
          estado?: string | null
          fecha_cierre?: string | null
          fecha_fin_prevista?: string | null
          fecha_inicio?: string
          fecha_primer_servicio?: string | null
          id?: string
          maquinista_id?: string
          observaciones?: string | null
          tipo?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expedientes_1603_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinista_certificaciones: {
        Row: {
          certificacion_id: string
          certificacion_nombre: string
          certificacion_tipo: string
          created_at: string | null
          fecha_obtencion: string | null
          fecha_ultimo_servicio: string | null
          id: string
          maquinista_id: string
          obtenida: boolean | null
          referencia_renovacion: string | null
          tipo_renovacion: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          certificacion_id: string
          certificacion_nombre: string
          certificacion_tipo: string
          created_at?: string | null
          fecha_obtencion?: string | null
          fecha_ultimo_servicio?: string | null
          id?: string
          maquinista_id: string
          obtenida?: boolean | null
          referencia_renovacion?: string | null
          tipo_renovacion?: string | null
          updated_at?: string | null
        }
        Update: {
          certificacion_id?: string
          certificacion_nombre?: string
          certificacion_tipo?: string
          created_at?: string | null
          fecha_obtencion?: string | null
          fecha_ultimo_servicio?: string | null
          id?: string
          maquinista_id?: string
          obtenida?: boolean | null
          referencia_renovacion?: string | null
          tipo_renovacion?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinista_certificaciones_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinista_inactividades: {
        Row: {
          created_at: string
          created_by: string | null
          fecha_fin: string | null
          fecha_inicio: string
          id: string
          maquinista_id: string
          motivo: string
          observaciones: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          fecha_fin?: string | null
          fecha_inicio: string
          id?: string
          maquinista_id: string
          motivo?: string
          observaciones?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string
          id?: string
          maquinista_id?: string
          motivo?: string
          observaciones?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinista_inactividades_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinista_reincorporacion_adjuntos: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          maquinista_id: string
          nombre: string
          reincorporacion_id: string
          ruta: string
          tamano: number | null
          tipo_mime: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          maquinista_id: string
          nombre: string
          reincorporacion_id: string
          ruta: string
          tamano?: number | null
          tipo_mime?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          maquinista_id?: string
          nombre?: string
          reincorporacion_id?: string
          ruta?: string
          tamano?: number | null
          tipo_mime?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinista_reincorporacion_adjuntos_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maquinista_reincorporacion_adjuntos_reincorporacion_id_fkey"
            columns: ["reincorporacion_id"]
            isOneToOne: false
            referencedRelation: "maquinista_reincorporaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinista_reincorporaciones: {
        Row: {
          created_at: string
          created_by: string | null
          fecha_aplicacion: string | null
          fecha_reincorporacion: string
          fecha_ultimo_servicio: string
          id: string
          maquinista_id: string
          medidas: string[]
          motivo: string | null
          observaciones: string | null
          responsable: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          fecha_aplicacion?: string | null
          fecha_reincorporacion: string
          fecha_ultimo_servicio: string
          id?: string
          maquinista_id: string
          medidas?: string[]
          motivo?: string | null
          observaciones?: string | null
          responsable?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fecha_aplicacion?: string | null
          fecha_reincorporacion?: string
          fecha_ultimo_servicio?: string
          id?: string
          maquinista_id?: string
          medidas?: string[]
          motivo?: string | null
          observaciones?: string | null
          responsable?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinista_reincorporaciones_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinistas: {
        Row: {
          activo: boolean | null
          apellidos: string
          bajo_pe_1603: boolean | null
          base: string
          created_at: string | null
          email: string | null
          fecha_ingreso: string | null
          fecha_licencia_conduccion: string | null
          fecha_primer_servicio: string | null
          id: string
          matricula: string
          nombre: string
          observaciones: string | null
          telefono: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean | null
          apellidos: string
          bajo_pe_1603?: boolean | null
          base: string
          created_at?: string | null
          email?: string | null
          fecha_ingreso?: string | null
          fecha_licencia_conduccion?: string | null
          fecha_primer_servicio?: string | null
          id?: string
          matricula: string
          nombre: string
          observaciones?: string | null
          telefono?: string | null
          updated_at?: string | null
        }
        Update: {
          activo?: boolean | null
          apellidos?: string
          bajo_pe_1603?: boolean | null
          base?: string
          created_at?: string | null
          email?: string | null
          fecha_ingreso?: string | null
          fecha_licencia_conduccion?: string | null
          fecha_primer_servicio?: string | null
          id?: string
          matricula?: string
          nombre?: string
          observaciones?: string | null
          telefono?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      partes: {
        Row: {
          acciones_tomadas: string | null
          archivo_url: string | null
          base: string | null
          causa: string | null
          confianza_global: number
          created_at: string
          created_by: string | null
          datos_extraidos: Json | null
          descripcion_hechos: string | null
          dudas_conflictos: Json | null
          estado: string
          fecha_parte: string | null
          firmante: string | null
          fuente_archivo: string | null
          hora_fin: string | null
          hora_inicio: string | null
          hora_parte: string | null
          id: string
          linea_tramo: string | null
          maquinista_id: string | null
          maquinista_texto: string | null
          minutos_retraso: number
          numero_parte: string | null
          observaciones: string | null
          responsable: string | null
          tipo_informe: string | null
          tipo_parte: string
          tren_servicio: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          acciones_tomadas?: string | null
          archivo_url?: string | null
          base?: string | null
          causa?: string | null
          confianza_global?: number
          created_at?: string
          created_by?: string | null
          datos_extraidos?: Json | null
          descripcion_hechos?: string | null
          dudas_conflictos?: Json | null
          estado?: string
          fecha_parte?: string | null
          firmante?: string | null
          fuente_archivo?: string | null
          hora_fin?: string | null
          hora_inicio?: string | null
          hora_parte?: string | null
          id?: string
          linea_tramo?: string | null
          maquinista_id?: string | null
          maquinista_texto?: string | null
          minutos_retraso?: number
          numero_parte?: string | null
          observaciones?: string | null
          responsable?: string | null
          tipo_informe?: string | null
          tipo_parte?: string
          tren_servicio?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          acciones_tomadas?: string | null
          archivo_url?: string | null
          base?: string | null
          causa?: string | null
          confianza_global?: number
          created_at?: string
          created_by?: string | null
          datos_extraidos?: Json | null
          descripcion_hechos?: string | null
          dudas_conflictos?: Json | null
          estado?: string
          fecha_parte?: string | null
          firmante?: string | null
          fuente_archivo?: string | null
          hora_fin?: string | null
          hora_inicio?: string | null
          hora_parte?: string | null
          id?: string
          linea_tramo?: string | null
          maquinista_id?: string | null
          maquinista_texto?: string | null
          minutos_retraso?: number
          numero_parte?: string | null
          observaciones?: string | null
          responsable?: string | null
          tipo_informe?: string | null
          tipo_parte?: string
          tren_servicio?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      plan_1201: {
        Row: {
          actuacion_id: string | null
          comentario_vencida: string | null
          created_at: string | null
          dia_desde_origen: number
          estado: string | null
          etiqueta: string
          expediente_id: string
          fecha_objetivo: string | null
          id: string
          justificado_inactividad: boolean
          obligatorio: boolean | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          actuacion_id?: string | null
          comentario_vencida?: string | null
          created_at?: string | null
          dia_desde_origen: number
          estado?: string | null
          etiqueta: string
          expediente_id: string
          fecha_objetivo?: string | null
          id?: string
          justificado_inactividad?: boolean
          obligatorio?: boolean | null
          tipo: string
        }
        Update: {
          actuacion_id?: string | null
          comentario_vencida?: string | null
          created_at?: string | null
          dia_desde_origen?: number
          estado?: string | null
          etiqueta?: string
          expediente_id?: string
          fecha_objetivo?: string | null
          id?: string
          justificado_inactividad?: boolean
          obligatorio?: boolean | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_1201_actuacion_id_fkey"
            columns: ["actuacion_id"]
            isOneToOne: false
            referencedRelation: "actuaciones_1201"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_1201_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes_1201"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_1603: {
        Row: {
          actuacion_id: string | null
          comentario_vencida: string | null
          created_at: string | null
          estado: string | null
          etiqueta: string | null
          expediente_id: string
          fin_ventana: string | null
          id: string
          inicio_ventana: string | null
          justificado_inactividad: boolean
          justificado_traslado: boolean | null
          mes: number
          orden: number | null
          tipo: string
          traslado_id: string | null
        }
        ComputedFields: never
        Insert: {
          actuacion_id?: string | null
          comentario_vencida?: string | null
          created_at?: string | null
          estado?: string | null
          etiqueta?: string | null
          expediente_id: string
          fin_ventana?: string | null
          id?: string
          inicio_ventana?: string | null
          justificado_inactividad?: boolean
          justificado_traslado?: boolean | null
          mes: number
          orden?: number | null
          tipo: string
          traslado_id?: string | null
        }
        Update: {
          actuacion_id?: string | null
          comentario_vencida?: string | null
          created_at?: string | null
          estado?: string | null
          etiqueta?: string | null
          expediente_id?: string
          fin_ventana?: string | null
          id?: string
          inicio_ventana?: string | null
          justificado_inactividad?: boolean
          justificado_traslado?: boolean | null
          mes?: number
          orden?: number | null
          tipo?: string
          traslado_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_1603_actuacion_id_fkey"
            columns: ["actuacion_id"]
            isOneToOne: false
            referencedRelation: "actuaciones_1603"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_1603_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes_1603"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_1603_traslado_id_fkey"
            columns: ["traslado_id"]
            isOneToOne: false
            referencedRelation: "traslados_1603"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_seguimiento_especial: {
        Row: {
          comentario_vencida: string | null
          created_at: string
          estado: string
          fecha_objetivo: string
          fecha_real: string | null
          id: string
          indice_prever: number | null
          justificado_inactividad: boolean
          observaciones: string | null
          registrado_por: string | null
          resultado: string | null
          seguimiento_id: string
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comentario_vencida?: string | null
          created_at?: string
          estado?: string
          fecha_objetivo: string
          fecha_real?: string | null
          id?: string
          indice_prever?: number | null
          justificado_inactividad?: boolean
          observaciones?: string | null
          registrado_por?: string | null
          resultado?: string | null
          seguimiento_id: string
          tipo: string
          updated_at?: string
        }
        Update: {
          comentario_vencida?: string | null
          created_at?: string
          estado?: string
          fecha_objetivo?: string
          fecha_real?: string | null
          id?: string
          indice_prever?: number | null
          justificado_inactividad?: boolean
          observaciones?: string | null
          registrado_por?: string | null
          resultado?: string | null
          seguimiento_id?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_seguimiento_especial_seguimiento_id_fkey"
            columns: ["seguimiento_id"]
            isOneToOne: false
            referencedRelation: "seguimientos_especiales"
            referencedColumns: ["id"]
          },
        ]
      }
      planes_vigilancia: {
        Row: {
          archived_at: string | null
          base: string
          categoria: string
          created_at: string
          created_by: string | null
          descripcion: string | null
          distribucion: string
          estado: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          modo_alcance: string
          nombre: string
          porcentaje: number | null
          responsable: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          base: string
          categoria: string
          created_at?: string
          created_by?: string | null
          descripcion?: string | null
          distribucion?: string
          estado?: string
          fecha_fin: string
          fecha_inicio: string
          id?: string
          modo_alcance?: string
          nombre: string
          porcentaje?: number | null
          responsable?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          base?: string
          categoria?: string
          created_at?: string
          created_by?: string | null
          descripcion?: string | null
          distribucion?: string
          estado?: string
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          modo_alcance?: string
          nombre?: string
          porcentaje?: number | null
          responsable?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      planes_vigilancia_acciones: {
        Row: {
          actuacion_plan_anual_id: string | null
          comunicacion_asunto: string | null
          comunicacion_destinatario: string | null
          comunicada: boolean
          comunicada_at: string | null
          comunicada_por: string | null
          created_at: string
          created_by: string | null
          estado: string
          fecha_prevista: string
          fecha_real: string | null
          id: string
          justificado_inactividad: boolean
          maquinista_id: string
          observaciones: string | null
          plan_id: string
          resultado: string | null
          tipo_accion: string
          tipo_accion_libre: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          actuacion_plan_anual_id?: string | null
          comunicacion_asunto?: string | null
          comunicacion_destinatario?: string | null
          comunicada?: boolean
          comunicada_at?: string | null
          comunicada_por?: string | null
          created_at?: string
          created_by?: string | null
          estado?: string
          fecha_prevista: string
          fecha_real?: string | null
          id?: string
          justificado_inactividad?: boolean
          maquinista_id: string
          observaciones?: string | null
          plan_id: string
          resultado?: string | null
          tipo_accion: string
          tipo_accion_libre?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          actuacion_plan_anual_id?: string | null
          comunicacion_asunto?: string | null
          comunicacion_destinatario?: string | null
          comunicada?: boolean
          comunicada_at?: string | null
          comunicada_por?: string | null
          created_at?: string
          created_by?: string | null
          estado?: string
          fecha_prevista?: string
          fecha_real?: string | null
          id?: string
          justificado_inactividad?: boolean
          maquinista_id?: string
          observaciones?: string | null
          plan_id?: string
          resultado?: string | null
          tipo_accion?: string
          tipo_accion_libre?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planes_vigilancia_acciones_actuacion_plan_anual_id_fkey"
            columns: ["actuacion_plan_anual_id"]
            isOneToOne: false
            referencedRelation: "actuaciones_plan_anual"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planes_vigilancia_acciones_maquinista_id_fkey"
            columns: ["maquinista_id"]
            isOneToOne: false
            referencedRelation: "maquinistas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planes_vigilancia_acciones_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "planes_vigilancia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planes_vigilancia_acciones_tipo_accion_fkey"
            columns: ["tipo_accion"]
            isOneToOne: false
            referencedRelation: "tipos_accion_vigilancia"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          apellidos: string | null
          created_at: string
          email: string
          id: string
          nombre: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apellidos?: string | null
          created_at?: string
          email: string
          id?: string
          nombre?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          apellidos?: string | null
          created_at?: string
          email?: string
          id?: string
          nombre?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      seguimientos_especiales: {
        Row: {
          cerrado_por: string | null
          created_at: string
          created_by: string | null
          email_asunto: string | null
          email_cuerpo: string | null
          email_destinatario: string | null
          email_enviado_at: string | null
          estado: string
          fecha_anomalia: string | null
          fecha_cierre: string | null
          fecha_fin: string | null
          fecha_inicio: string
          id: string
          indice_prever: number | null
          maquinista_id: string
          motivo: string
          observaciones: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cerrado_por?: string | null
          created_at?: string
          created_by?: string | null
          email_asunto?: string | null
          email_cuerpo?: string | null
          email_destinatario?: string | null
          email_enviado_at?: string | null
          estado?: string
          fecha_anomalia?: string | null
          fecha_cierre?: string | null
          fecha_fin?: string | null
          fecha_inicio: string
          id?: string
          indice_prever?: number | null
          maquinista_id: string
          motivo: string
          observaciones?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cerrado_por?: string | null
          created_at?: string
          created_by?: string | null
          email_asunto?: string | null
          email_cuerpo?: string | null
          email_destinatario?: string | null
          email_enviado_at?: string | null
          estado?: string
          fecha_anomalia?: string | null
          fecha_cierre?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string
          id?: string
          indice_prever?: number | null
          maquinista_id?: string
          motivo?: string
          observaciones?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      tipos_accion_vigilancia: {
        Row: {
          activo: boolean
          categoria_plan: string
          created_at: string
          descripcion: string | null
          id: string
          nombre: string
          orden: number
          tipo_plan_anual: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          categoria_plan?: string
          created_at?: string
          descripcion?: string | null
          id: string
          nombre: string
          orden?: number
          tipo_plan_anual?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          categoria_plan?: string
          created_at?: string
          descripcion?: string | null
          id?: string
          nombre?: string
          orden?: number
          tipo_plan_anual?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      traslados_1603: {
        Row: {
          base_destino: string
          base_origen: string
          created_at: string
          expediente_id: string
          fecha_traslado: string
          id: string
          observaciones: string | null
          registrado_por: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          base_destino: string
          base_origen: string
          created_at?: string
          expediente_id: string
          fecha_traslado: string
          id?: string
          observaciones?: string | null
          registrado_por?: string | null
          tipo?: string
        }
        Update: {
          base_destino?: string
          base_origen?: string
          created_at?: string
          expediente_id?: string
          fecha_traslado?: string
          id?: string
          observaciones?: string | null
          registrado_por?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "traslados_1603_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes_1603"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      visitas_base: {
        Row: {
          acta_completa: string | null
          archivo_nombre: string | null
          archivo_url: string | null
          base_id: string
          base_nombre: string
          created_at: string
          created_by: string | null
          estado_analisis: string
          fecha_visita: string
          id: string
          no_conformidades: Json | null
          puntos_fuertes: Json | null
          puntos_mejora: Json | null
          resumen: string | null
          tipo: string
          titulo: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          acta_completa?: string | null
          archivo_nombre?: string | null
          archivo_url?: string | null
          base_id: string
          base_nombre: string
          created_at?: string
          created_by?: string | null
          estado_analisis?: string
          fecha_visita?: string
          id?: string
          no_conformidades?: Json | null
          puntos_fuertes?: Json | null
          puntos_mejora?: Json | null
          resumen?: string | null
          tipo?: string
          titulo: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          acta_completa?: string | null
          archivo_nombre?: string | null
          archivo_url?: string | null
          base_id?: string
          base_nombre?: string
          created_at?: string
          created_by?: string | null
          estado_analisis?: string
          fecha_visita?: string
          id?: string
          no_conformidades?: Json | null
          puntos_fuertes?: Json | null
          puntos_mejora?: Json | null
          resumen?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visitas_base_base_id_fkey"
            columns: ["base_id"]
            isOneToOne: false
            referencedRelation: "bases_conduccion"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_base:
        | { Args: { _base_nombre: string; _user_id: string }; Returns: boolean }
        | { Args: { _base_nombre: string; _user_id: string }; Returns: boolean }
      can_admin_base:
        | { Args: { _base_nombre: string; _user_id: string }; Returns: boolean }
        | { Args: { _base_nombre: string; _user_id: string }; Returns: boolean }
      doc_importar_sondeo: {
        Args: {
          _base: string
          _fecha: string
          _filas: Json
          _modo: string
          _nombre_archivo: string
          _reemplazar?: boolean
        }
        Returns: Json
      }
      doc_sondeo_base: { Args: { _sondeo_id: string }; Returns: string }
      gestor_can_manage_user: {
        Args: { _gestor_id: string; _user_id: string }
        Returns: boolean
      }
      has_any_role: { Args: { _user_id: string }; Returns: boolean }
      has_role:
        | {
            Args: {
              _role: Database["public"]["Enums"]["app_role"]
              _user_id: string
            }
            Returns: boolean
          }
        | {
            Args: {
              _role: Database["public"]["Enums"]["app_role"]
              _user_id: string
            }
            Returns: boolean
          }
      is_gestor: { Args: { _user_id: string }; Returns: boolean }
      recalcular_plan_1201: {
        Args: { _expediente_id: string; _fecha_origen: string }
        Returns: undefined
      }
      recalcular_plan_1603: {
        Args: { _expediente_id: string; _fecha_origen: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "mando" | "gestor"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "mando", "gestor"],
    },
  },
} as const
