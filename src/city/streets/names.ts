import { type City, type Edge, toMeters } from '../city'
import { hash } from './noise'

/** Real names by `edge.street` of public/a/city.bin. If that file is rebuilt with build-city, this table must be rebuilt. */
const REAL: Record<string, readonly number[]> = {
  // Centro
  'Av. 9 de Julio': [71, 74, 76], 'Av. Corrientes': [580, 645], 'Av. Roque Sáenz Peña': [419, 422, 460], Lavalle: [487, 1240], 'Tucumán': [548, 1393, 2450], Viamonte: [2386, 3327],
  'Av. Córdoba': [239, 260], Sarmiento: [1340, 4526, 4520], 'Tte. Gral. Perón': [1206, 3635], 'Bartolomé Mitre': [469, 3894], 'Av. Rivadavia': [4509, 4524], 'Av. de Mayo': [400],
  Cerrito: [1215, 3320], Lima: [3279], 'Carlos Pellegrini': [267, 830, 3293, 3306], 'Av. L. N. Alem': [988],
  // San Telmo
  'Av. Independencia': [598, 702], 'Av. San Juan': [678], 'Av. Juan de Garay': [606], 'Av. Paseo Colón': [86, 336, 570, 571], 'Av. Ing. Huergo': [495], Azopardo: [911], Balcarce: [3490], Brasil: [10],
  Cochabamba: [1149], 'Humberto 1°': [1179], 'Carlos Calvo': [3626, 1142], 'Estados Unidos': [3628, 497], 'Pje. Giuffra': [4521], 'Pje. San Lorenzo': [4505], Chile: [972, 995], 'México': [1151], Venezuela: [1152], Moreno: [2383],
  // La Boca
  'Av. Almirante Brown': [171, 882], Necochea: [1894], 'Martín Rodríguez': [1083], Palos: [1283], 'J. de Dios Filiberto': [4571], 'Del Valle Iberlucea': [3295], Irala: [1264], Hernandarias: [2525], 'Ministro Brin': [2896],
  'W. Villafañe': [826, 3404], 'Aristóbulo del Valle': [2421], 'Pinzón': [2475], Brandsen: [1575], 'Suárez': [3463], 'Olavarría': [1246], 'Aráoz de Lamadrid': [1697], Magallanes: [3537], Garibaldi: [994],
  // Palermo and Recoleta
  'Av. del Libertador': [18, 25, 134, 975, 862, 238, 269], 'Av. Figueroa Alcorta': [107, 205, 197], 'Av. Sarmiento': [227, 283], 'Av. Casares': [145], 'República de la India': [2890], Lafinur: [2518], 'Cerviño': [1876],
  'Av. Las Heras': [564], 'Av. Pueyrredón': [549, 1076], 'Av. Callao': [788], 'Av. Alvear': [633], 'Av. Pres. Quintana': [735], Guido: [3470], Posadas: [417], 'Vicente López': [397], 'Junín': [470, 936],
  Ayacucho: [3494], 'Rodríguez Peña': [3418], 'J. E. Uriburu': [3011], 'Azcuénaga': [3374, 1982],
  // Núñez, Madero, Mataderos
  'Av. Udaondo': [147, 148], 'Av. Moreau de Justo': [445, 1013], 'Pierina Dealessi': [3616, 3401], 'Olga Cossettini': [1704, 1485], 'Juana Manso': [247, 471], 'Aimé Painé': [951, 1217], 'Av. Belgrano': [219], 'Azucena Villaflor': [19],
  'Av. Hernán Giralt': [1115], 'Av. T. Achával Rodríguez': [223], 'Av. Juan B. Alberdi': [188], 'Av. L. de la Torre': [563], 'Av. de los Corrales': [600],
}
/** Streets crossing Rivadavia change name: [to the south, to the north]. */
const SPLIT: Record<number, readonly [string, string]> = {
  860: ['Defensa', 'Reconquista'], 1132: ['Bolívar', 'San Martín'], 2506: ['Perú', 'Florida'], 3506: ['Chacabuco', 'Maipú'], 3769: ['Chacabuco', 'Maipú'], 2770: ['Piedras', 'Esmeralda'], 3857: ['Piedras', 'Esmeralda'], 4514: ['Piedras', 'Esmeralda'],
  3111: ['Tacuarí', 'Suipacha'], 3548: ['Tacuarí', 'Suipacha'], 1243: ['B. de Irigoyen', 'Carlos Pellegrini'], 1312: ['Salta', 'Libertad'], 873: ['Salta', 'Libertad'], 978: ['Santiago del Estero', 'Talcahuano'], 512: ['San José', 'Uruguay'],
}
const RIVADAVIA = toMeters(-58.38, -34.6083).z

const AVENUES = ['San Martín', 'Boedo', 'La Plata', 'Directorio', 'Asamblea', 'Eva Perón', 'Juan B. Justo', 'Gaona', 'Ángel Gallardo', 'Triunvirato', 'Álvarez Thomas', 'Forest', 'Elcano', 'Cabildo', 'Congreso', 'Beiró', 'Nazca', 'Segurola', 'Cruz', 'Vélez Sarsfield', 'Montes de Oca', 'Caseros', 'Entre Ríos', 'Jujuy', 'Medrano', 'Honorio Pueyrredón']
const STREETS = [
  'Thames', 'Gurruchaga', 'Armenia', 'Malabia', 'Costa Rica', 'El Salvador', 'Honduras', 'Gorriti', 'Cabrera', 'Niceto Vega', 'Loyola', 'Aguirre', 'Vera', 'Bonpland', 'Fitz Roy', 'Humboldt', 'Carranza', 'Guatemala', 'Soler', 'Charcas', 'Güemes', 'Arenales', 'Juncal', 'French', 'Billinghurst',
  'Gallo', 'Bulnes', 'Salguero', 'Mansilla', 'Yatay', 'Rawson', 'Bogotá', 'Yerbal', 'Aranguren', 'Neuquén', 'Méndez de Andés', 'Planes', 'Remedios de Escalada', 'Bacacay', 'Condarco', 'Terrada', 'Helguera', 'Cuenca', 'Campana', 'Concordia', 'Emilio Lamarca', 'Artigas', 'Bolivia', 'Culpina', 'Lautaro',
  'Pumacahua', 'Varela', 'Quirno', 'Rivera Indarte', 'Tandil', 'Remedios', 'Zuviría', 'Tejedor', 'Puan', 'Hortiguera', 'Miró', 'Emilio Mitre', 'Centenera', 'Avelino Díaz', 'Salas', 'Garay', 'Pavón', 'Constitución', 'Castro Barros', 'Colombres', 'Maza', 'Treinta y Tres', 'Inclán', 'Salcedo', 'Virrey Loreto',
  'La Pampa', 'Sucre', 'Echeverría', 'Juramento', 'Mendoza', 'Olazábal', 'Blanco Encalada', 'Roosevelt', 'Quesada', 'Iberá', 'Guayra', 'Ramallo', 'Arribeños', 'Vuelta de Obligado', 'Cuba', 'Arcos', 'O\'Higgins', 'Amenábar', 'Moldes', 'Ciudad de la Paz', 'Zapiola', 'Conesa', 'Superí', 'Estomba', 'Tronador',
  'Andonaegui', 'Bauness', 'Pacheco', 'Altolaguirre', 'Lavallol', 'Zárraga', 'Heredia', 'Plaza', 'Holmberg', 'Donado', 'Valdenegro', 'Oliden', 'Pieres', 'Cosquín', 'Larrazábal', 'Timoteo Gordillo', 'Andalgalá', 'Tapalqué', 'Garzón', 'Bragado', 'Murguiondo', 'Cafayate', 'Escalada', 'Montiel', 'Saladillo',
]

export function createNames(city: City): (e: Edge) => string {
  const real = new Map(Object.entries(REAL).flatMap(([name, ids]) => ids.map((id) => [id, name] as const)))
  const wide = new Set(city.edges.filter((e) => e.width >= 25).map((e) => e.street))
  return (e) => {
    const split = SPLIT[e.street]
    if (split) return split[city.nodes[e.a].z + city.nodes[e.b].z > RIVADAVIA * 2 ? 0 : 1]
    const known = real.get(e.street)
    if (known) return known
    return wide.has(e.street) ? `Av. ${AVENUES[Math.floor(hash(e.street + 0.5) * AVENUES.length)]}` : STREETS[Math.floor(hash(e.street + 0.25) * STREETS.length)]
  }
}
