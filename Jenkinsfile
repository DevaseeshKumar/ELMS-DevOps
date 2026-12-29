pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build and start with Docker Compose') {
            steps {
                withCredentials([file(credentialsId: 'elms-env-file', variable: 'ELMS_ENV_FILE')]) {
                    script {
                        try {
                            bat 'copy /Y "%ELMS_ENV_FILE%" .env'
                            bat 'docker compose up --build -d'
                        } finally {
                            bat 'if exist .env del /f /q .env'
                        }
                    }
                }
            }
        }
    }

    post {
        success {
            echo 'Compose services built and started successfully.'
        }
        failure {
            echo 'Pipeline failed. Check the stage logs and Docker Compose status.'
        }
    }
}
