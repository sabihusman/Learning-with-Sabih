import SwiftUI

@main
struct LearnWithSabihApp: App {
    var body: some Scene {
        WindowGroup {
            SiteView()
                .background(Color("Paper").ignoresSafeArea())
        }
    }
}
