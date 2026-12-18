void main() {
    clipAntimeridian();
    fragColor = getFogColor();
    if (fragColor.a == 0.0) discard;
}
