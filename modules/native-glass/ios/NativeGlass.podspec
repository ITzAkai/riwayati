Pod::Spec.new do |s|
  s.name           = 'NativeGlass'
  s.version        = '1.0.0'
  s.summary        = 'Native iOS 26 UIGlassEffect view for Riwayati'
  s.description    = 'Renders Apple Liquid Glass (UIGlassEffect) on iOS 26+ with UIBlurEffect fallback on older iOS versions.'
  s.license        = 'MIT'
  s.author         = 'ITzAkai'
  s.homepage       = 'https://github.com/ITzAkai/riwayati'
  s.platforms      = { :ios => '15.5' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
end
