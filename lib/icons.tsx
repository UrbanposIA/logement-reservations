// Bibliothèque d'icônes : sections « Infos maison » et menu de l'application.
// Une section enregistre "i:nom" (ex. "i:waves") ; les anciennes sections gardent leur emoji.
import {
  AirVent, Armchair, Baby, Bath, Bed, BedDouble, Bike, BookOpen, BriefcaseMedical, Bus, Building2, Calendar, CalendarDays,
  Car, ChefHat, CigaretteOff, CircleParking, ClipboardCheck, Clock, Coffee, CookingPot, CreditCard, DoorClosed, DoorOpen,
  Dog, Droplets, Dumbbell, Euro, Fan, Fence, FireExtinguisher, Flame, Flower2, Footprints, Gamepad2, Gift, Hammer, Heart,
  Heater, House, Info, Key, KeyRound, Lamp, Laptop, Leaf, Lightbulb, List, Lock, LogIn, LogOut, Mail, Map, MapPin,
  MessageSquare, Microwave, Mountain, Music, Package, PawPrint, Phone, Pill, Plane, Plug, Recycle, Refrigerator, Sailboat,
  ShieldCheck, Shirt, ShoppingCart, ShowerHead, Siren, Smile, Snowflake, Sofa, Sparkles, Speaker, SprayCan, Star, Sun,
  Tent, Thermometer, TrainFront, Trash2, TreePine, Trees, TriangleAlert, Tv, Umbrella, UserRound, Users, Utensils,
  VolumeX, WashingMachine, Waves, Wifi, Wine, Wrench, Zap,
  type LucideIcon,
} from "lucide-react";

type Entry = { Icon: LucideIcon; label: string; group: string };

/** Icônes proposées dans le sélecteur, par thème. La clé est ce qui est enregistré. */
export const HOUSE_ICONS: Record<string, Entry> = {
  // Arrivée et départ
  key: { Icon: Key, label: "Clé", group: "Arrivée et départ" },
  "key-round": { Icon: KeyRound, label: "Boîte à clés", group: "Arrivée et départ" },
  "door-open": { Icon: DoorOpen, label: "Arrivée", group: "Arrivée et départ" },
  "door-closed": { Icon: DoorClosed, label: "Porte", group: "Arrivée et départ" },
  "log-in": { Icon: LogIn, label: "Entrée", group: "Arrivée et départ" },
  "log-out": { Icon: LogOut, label: "Départ", group: "Arrivée et départ" },
  clock: { Icon: Clock, label: "Horaires", group: "Arrivée et départ" },
  calendar: { Icon: CalendarDays, label: "Calendrier", group: "Arrivée et départ" },
  lock: { Icon: Lock, label: "Sécurité", group: "Arrivée et départ" },
  "map-pin": { Icon: MapPin, label: "Adresse", group: "Arrivée et départ" },
  parking: { Icon: CircleParking, label: "Parking", group: "Arrivée et départ" },
  car: { Icon: Car, label: "Voiture", group: "Arrivée et départ" },
  // Maison
  house: { Icon: House, label: "Maison", group: "Maison" },
  wifi: { Icon: Wifi, label: "Wi-Fi", group: "Maison" },
  tv: { Icon: Tv, label: "Télévision", group: "Maison" },
  speaker: { Icon: Speaker, label: "Enceinte", group: "Maison" },
  laptop: { Icon: Laptop, label: "Ordinateur", group: "Maison" },
  sofa: { Icon: Sofa, label: "Salon", group: "Maison" },
  armchair: { Icon: Armchair, label: "Fauteuil", group: "Maison" },
  bed: { Icon: Bed, label: "Chambre", group: "Maison" },
  "bed-double": { Icon: BedDouble, label: "Lit double", group: "Maison" },
  lamp: { Icon: Lamp, label: "Lampe", group: "Maison" },
  lightbulb: { Icon: Lightbulb, label: "Éclairage", group: "Maison" },
  plug: { Icon: Plug, label: "Prises", group: "Maison" },
  zap: { Icon: Zap, label: "Électricité", group: "Maison" },
  thermometer: { Icon: Thermometer, label: "Température", group: "Maison" },
  heater: { Icon: Heater, label: "Chauffage", group: "Maison" },
  flame: { Icon: Flame, label: "Cheminée", group: "Maison" },
  snowflake: { Icon: Snowflake, label: "Climatisation", group: "Maison" },
  "air-vent": { Icon: AirVent, label: "Ventilation", group: "Maison" },
  fan: { Icon: Fan, label: "Ventilateur", group: "Maison" },
  // Cuisine et entretien
  utensils: { Icon: Utensils, label: "Couverts", group: "Cuisine et entretien" },
  "cooking-pot": { Icon: CookingPot, label: "Cuisine", group: "Cuisine et entretien" },
  "chef-hat": { Icon: ChefHat, label: "Chef", group: "Cuisine et entretien" },
  coffee: { Icon: Coffee, label: "Café", group: "Cuisine et entretien" },
  wine: { Icon: Wine, label: "Vin", group: "Cuisine et entretien" },
  fridge: { Icon: Refrigerator, label: "Frigo", group: "Cuisine et entretien" },
  microwave: { Icon: Microwave, label: "Micro-ondes", group: "Cuisine et entretien" },
  "washing-machine": { Icon: WashingMachine, label: "Lave-linge", group: "Cuisine et entretien" },
  shirt: { Icon: Shirt, label: "Linge", group: "Cuisine et entretien" },
  shower: { Icon: ShowerHead, label: "Douche", group: "Cuisine et entretien" },
  bath: { Icon: Bath, label: "Salle de bain", group: "Cuisine et entretien" },
  "spray-can": { Icon: SprayCan, label: "Ménage", group: "Cuisine et entretien" },
  sparkles: { Icon: Sparkles, label: "Propreté", group: "Cuisine et entretien" },
  trash: { Icon: Trash2, label: "Poubelles", group: "Cuisine et entretien" },
  recycle: { Icon: Recycle, label: "Tri", group: "Cuisine et entretien" },
  wrench: { Icon: Wrench, label: "Bricolage", group: "Cuisine et entretien" },
  hammer: { Icon: Hammer, label: "Outils", group: "Cuisine et entretien" },
  // Extérieur et loisirs
  waves: { Icon: Waves, label: "Piscine", group: "Extérieur et loisirs" },
  droplets: { Icon: Droplets, label: "Eau", group: "Extérieur et loisirs" },
  sun: { Icon: Sun, label: "Soleil", group: "Extérieur et loisirs" },
  umbrella: { Icon: Umbrella, label: "Parasol", group: "Extérieur et loisirs" },
  "tree-pine": { Icon: TreePine, label: "Jardin", group: "Extérieur et loisirs" },
  trees: { Icon: Trees, label: "Forêt", group: "Extérieur et loisirs" },
  flower: { Icon: Flower2, label: "Fleurs", group: "Extérieur et loisirs" },
  leaf: { Icon: Leaf, label: "Nature", group: "Extérieur et loisirs" },
  fence: { Icon: Fence, label: "Clôture", group: "Extérieur et loisirs" },
  mountain: { Icon: Mountain, label: "Montagne", group: "Extérieur et loisirs" },
  footprints: { Icon: Footprints, label: "Balades", group: "Extérieur et loisirs" },
  bike: { Icon: Bike, label: "Vélo", group: "Extérieur et loisirs" },
  sailboat: { Icon: Sailboat, label: "Bateau", group: "Extérieur et loisirs" },
  tent: { Icon: Tent, label: "Camping", group: "Extérieur et loisirs" },
  dumbbell: { Icon: Dumbbell, label: "Sport", group: "Extérieur et loisirs" },
  gamepad: { Icon: Gamepad2, label: "Jeux", group: "Extérieur et loisirs" },
  book: { Icon: BookOpen, label: "Lecture", group: "Extérieur et loisirs" },
  music: { Icon: Music, label: "Musique", group: "Extérieur et loisirs" },
  // Pratique
  info: { Icon: Info, label: "Information", group: "Pratique" },
  alert: { Icon: TriangleAlert, label: "Attention", group: "Pratique" },
  shield: { Icon: ShieldCheck, label: "Règles", group: "Pratique" },
  "volume-x": { Icon: VolumeX, label: "Silence", group: "Pratique" },
  "no-smoking": { Icon: CigaretteOff, label: "Non-fumeur", group: "Pratique" },
  dog: { Icon: Dog, label: "Chien", group: "Pratique" },
  paw: { Icon: PawPrint, label: "Animaux", group: "Pratique" },
  baby: { Icon: Baby, label: "Enfants", group: "Pratique" },
  phone: { Icon: Phone, label: "Téléphone", group: "Pratique" },
  mail: { Icon: Mail, label: "Courrier", group: "Pratique" },
  map: { Icon: Map, label: "Carte", group: "Pratique" },
  cart: { Icon: ShoppingCart, label: "Courses", group: "Pratique" },
  euro: { Icon: Euro, label: "Paiement", group: "Pratique" },
  card: { Icon: CreditCard, label: "Carte bancaire", group: "Pratique" },
  medical: { Icon: BriefcaseMedical, label: "Premiers soins", group: "Pratique" },
  pill: { Icon: Pill, label: "Pharmacie", group: "Pratique" },
  siren: { Icon: Siren, label: "Urgences", group: "Pratique" },
  extinguisher: { Icon: FireExtinguisher, label: "Extincteur", group: "Pratique" },
  bus: { Icon: Bus, label: "Bus", group: "Pratique" },
  train: { Icon: TrainFront, label: "Train", group: "Pratique" },
  plane: { Icon: Plane, label: "Avion", group: "Pratique" },
  gift: { Icon: Gift, label: "Cadeau", group: "Pratique" },
  heart: { Icon: Heart, label: "Coup de cœur", group: "Pratique" },
  star: { Icon: Star, label: "À ne pas manquer", group: "Pratique" },
  smile: { Icon: Smile, label: "Bienvenue", group: "Pratique" },
};

/** Icônes du menu de l'application. */
export const NAV_ICONS: Record<string, LucideIcon> = {
  calendar: Calendar,
  list: List,
  users: Users,
  clipboard: ClipboardCheck,
  messages: MessageSquare,
  info: Info,
  package: Package,
  building: Building2,
  team: UserRound,
  house: House,
};

/** Affiche l'icône d'une section : icône de la bibliothèque ou emoji. */
export function SectionIcon({ icon, className = "h-5 w-5" }: { icon: string | null | undefined; className?: string }) {
  if (!icon) return null;
  if (icon.startsWith("i:")) {
    const e = HOUSE_ICONS[icon.slice(2)];
    return e ? <e.Icon className={className} aria-hidden strokeWidth={1.75} /> : null;
  }
  return <span aria-hidden>{icon}</span>;
}
