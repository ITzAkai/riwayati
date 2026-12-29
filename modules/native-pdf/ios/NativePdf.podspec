Pod::Spec.new do |s|
  s.name           = 'NativePdf'
  s.version        = '1.0.0'
  s.summary        = 'Native iOS PDFKit viewer and text extractor for Riwayati'
  s.description    = 'Provides PDFView rendering and PDFPage text extraction for local PDF books in Riwayati.'
  s.license        = 'MIT'
  s.author         = 'ITzAkai'
  s.homepage       = 'https://github.com/ITzAkai/riwayati'
  s.platforms      = { :ios => '15.5' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'PDFKit', 'UIKit', 'Vision'

  s.source_files = "**/*.{h,m,swift}"
end
