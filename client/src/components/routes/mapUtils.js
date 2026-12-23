export function hasVerifiedCoordinate(stage) {
  return stage.coordinates_verified === true
    && ["matatu_stage", "bus_stop"].includes(stage.stop_type)
    && Number.isFinite(stage.latitude)
    && Number.isFinite(stage.longitude)
    && stage.latitude >= -90
    && stage.latitude <= 90
    && stage.longitude >= -180
    && stage.longitude <= 180;
}
